import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  UserPlus,
  Pencil,
  UserX,
  RotateCcw,
  Search,
  Star,
  X,
  Check,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import type { NoticeState } from '../types/gearInventory'
import { UUID_REGEX } from '../types/gearInventory'
import type { RegisteredEmployee } from '../gearIssue/GearIssueTab'

interface EmployeeRegisterTabProps {
  dbConnected: boolean
  employees: RegisteredEmployee[]
  onEmployeesChange: React.Dispatch<React.SetStateAction<RegisteredEmployee[]>>
  onNotice: (nextNotice: NoticeState | null) => void
}

interface EmployeeFormState {
  empNo: string
  empName: string
  workplace: string
  department: string
  jobGroup: string
  positionGrade: string
}

const EMPTY_FORM: EmployeeFormState = {
  empNo: '',
  empName: '',
  workplace: '',
  department: '',
  jobGroup: '관리직',
  positionGrade: '',
}

const fieldInputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none'

export function EmployeeRegisterTab({
  dbConnected,
  employees,
  onEmployeesChange,
  onNotice,
}: EmployeeRegisterTabProps) {
  const [searchKeyword, setSearchKeyword] = useState('')
  const [workplaceFilter, setWorkplaceFilter] = useState('ALL')
  const [jobGroupFilter, setJobGroupFilter] = useState('ALL')
  const [statusFilter, setStatusFilter] = useState<'ACTIVE' | 'RESIGNED' | 'ALL'>('ACTIVE')

  // 기본 닫힘 상태: '신규 사원 등록' 버튼 클릭 시 열리고, 신규 사원 저장 완료 시 자동 접힘
  const [isRegisterFormOpen, setIsRegisterFormOpen] = useState(false)
  const [editingTarget, setEditingTarget] = useState<RegisteredEmployee | null>(null)
  const [form, setForm] = useState<EmployeeFormState>(EMPTY_FORM)
  const [saving, setSaving] = useState(false)

  const closeAndResetForm = useCallback(() => {
    setEditingTarget(null)
    setForm(EMPTY_FORM)
    setIsRegisterFormOpen(false)
  }, [])

  useEffect(() => {
    if (!editingTarget) return
    setForm({
      empNo: editingTarget.empNo ?? '',
      empName: editingTarget.empName ?? '',
      workplace: editingTarget.workplace ?? '',
      department: editingTarget.department ?? '',
      jobGroup: editingTarget.jobGroup || '관리직',
      positionGrade: editingTarget.positionGrade ?? '',
    })
  }, [editingTarget])

  const workplaceOptions = useMemo(() => {
    const set = new Set<string>()
    for (const emp of employees) {
      const wp = emp.workplace?.trim()
      if (wp) set.add(wp)
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [employees])

  const jobGroupOptions = useMemo(() => {
    const set = new Set<string>(['관리직', '생산직'])
    for (const emp of employees) {
      const jg = emp.jobGroup?.trim()
      if (jg) set.add(jg)
    }
    return Array.from(set)
  }, [employees])

  const filteredEmployees = useMemo(() => {
    const q = searchKeyword.trim().toLowerCase()
    return employees.filter((emp) => {
      const active = emp.isActive !== false
      if (statusFilter === 'ACTIVE' && !active) return false
      if (statusFilter === 'RESIGNED' && active) return false
      if (workplaceFilter !== 'ALL' && emp.workplace.trim() !== workplaceFilter) return false
      if (jobGroupFilter !== 'ALL' && emp.jobGroup.trim() !== jobGroupFilter) return false

      if (!q) return true
      return (
        emp.empNo.toLowerCase().includes(q) ||
        emp.empName.toLowerCase().includes(q) ||
        emp.workplace.toLowerCase().includes(q) ||
        emp.department.toLowerCase().includes(q) ||
        emp.jobGroup.toLowerCase().includes(q) ||
        (emp.positionGrade ?? '').toLowerCase().includes(q)
      )
    })
  }, [employees, searchKeyword, workplaceFilter, jobGroupFilter, statusFilter])

  const getNextSortNo = useCallback(() => {
    const maxSort = employees.reduce((max, emp) => {
      const num =
        typeof emp.sortNo === 'number' && Number.isFinite(emp.sortNo) ? emp.sortNo : 0
      return Math.max(max, num)
    }, 0)
    return maxSort + 1
  }, [employees])

  const handleToggleRegisterForm = () => {
    if (editingTarget) {
      setEditingTarget(null)
      setForm(EMPTY_FORM)
      setIsRegisterFormOpen(true)
      return
    }
    setIsRegisterFormOpen((prev) => {
      const next = !prev
      if (!next) setForm(EMPTY_FORM)
      return next
    })
  }

  const handleStartEdit = (emp: RegisteredEmployee) => {
    setEditingTarget(emp)
    setIsRegisterFormOpen(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const cleanEmpNo = form.empNo.trim()
    const cleanEmpName = form.empName.trim()
    const cleanWorkplace = form.workplace.trim()
    const cleanDepartment = form.department.trim()
    const cleanJobGroup = form.jobGroup.trim()
    const cleanPositionGrade = form.positionGrade.trim()

    if (!cleanEmpNo || !cleanEmpName) {
      onNotice({ ok: false, msg: '사원번호와 성명은 필수 입력 항목입니다.' })
      return
    }

    const duplicate = employees.find(
      (emp) =>
        emp.empNo.trim().toLowerCase() === cleanEmpNo.toLowerCase() &&
        (!editingTarget ||
          (editingTarget.id && emp.id !== editingTarget.id) ||
          (!editingTarget.id && emp.empNo !== editingTarget.empNo))
    )
    if (duplicate) {
      onNotice({
        ok: false,
        msg: `이미 등록된 사원번호입니다: ${cleanEmpNo} (${duplicate.empName})`,
      })
      return
    }

    setSaving(true)
    try {
      if (editingTarget) {
        const payload = {
          emp_no: cleanEmpNo,
          emp_name: cleanEmpName,
          workplace: cleanWorkplace || null,
          department: cleanDepartment || null,
          job_group: cleanJobGroup || null,
          position_grade: cleanPositionGrade || null,
          updated_at: new Date().toISOString(),
        }

        if (dbConnected) {
          const query = supabase.from('employees').update(payload)
          const { error } =
            editingTarget.id && UUID_REGEX.test(editingTarget.id)
              ? await query.eq('id', editingTarget.id)
              : await query.eq('emp_no', editingTarget.empNo)
          if (error) throw error
        }

        onEmployeesChange((prev) =>
          prev.map((emp) => {
            const matches =
              (editingTarget.id && emp.id === editingTarget.id) ||
              (!editingTarget.id && emp.empNo === editingTarget.empNo)
            if (!matches) return emp
            return {
              ...emp,
              empNo: cleanEmpNo,
              empName: cleanEmpName,
              workplace: cleanWorkplace,
              department: cleanDepartment,
              jobGroup: cleanJobGroup,
              positionGrade: cleanPositionGrade,
            }
          })
        )

        onNotice({
          ok: true,
          msg: `사원 정보 수정 완료: ${cleanEmpName} (${cleanEmpNo})`,
        })
        closeAndResetForm()
      } else {
        const nextSortNo = getNextSortNo()
        const payload = {
          emp_no: cleanEmpNo,
          emp_name: cleanEmpName,
          workplace: cleanWorkplace || null,
          department: cleanDepartment || null,
          job_group: cleanJobGroup || null,
          position_grade: cleanPositionGrade || null,
          sort_no: nextSortNo,
          is_favorite: false,
          is_active: true,
        }

        let createdId: string | undefined = undefined

        if (dbConnected) {
          const { data, error } = await supabase
            .from('employees')
            .insert(payload)
            .select('id')
            .single()
          if (error) throw error
          if (data?.id) createdId = String(data.id)
        }

        const nextEmp: RegisteredEmployee = {
          id: createdId,
          empNo: cleanEmpNo,
          empName: cleanEmpName,
          workplace: cleanWorkplace,
          department: cleanDepartment,
          jobGroup: cleanJobGroup,
          positionGrade: cleanPositionGrade,
          sortNo: nextSortNo,
          isFavorite: false,
          isActive: true,
        }

        onEmployeesChange((prev) => [...prev, nextEmp])
        onNotice({
          ok: true,
          msg: `신규 사원 등록 완료: ${cleanEmpName} (${cleanEmpNo})`,
        })
        setForm(EMPTY_FORM)
        setIsRegisterFormOpen(false)
      }
    } catch (err: any) {
      onNotice({
        ok: false,
        msg: `사원 저장 오류: ${err?.message ?? '확인 필요'}`,
      })
    } finally {
      setSaving(false)
    }
  }

  const handleToggleActiveStatus = async (emp: RegisteredEmployee) => {
    const currentActive = emp.isActive !== false
    const nextActive = !currentActive
    const actionLabel = nextActive ? '재직 복구' : '퇴사 처리'

    setSaving(true)
    try {
      if (dbConnected) {
        const query = supabase.from('employees').update({
          is_active: nextActive,
          updated_at: new Date().toISOString(),
        })
        const { error } =
          emp.id && UUID_REGEX.test(emp.id)
            ? await query.eq('id', emp.id)
            : await query.eq('emp_no', emp.empNo)
        if (error) throw error
      }

      onEmployeesChange((prev) =>
        prev.map((row) => {
          const matches =
            (emp.id && row.id === emp.id) || (!emp.id && row.empNo === emp.empNo)
          return matches ? { ...row, isActive: nextActive } : row
        })
      )

      onNotice({
        ok: true,
        msg: `${actionLabel} 완료: ${emp.empName} (${emp.empNo})`,
      })
    } catch (err: any) {
      onNotice({
        ok: false,
        msg: `${actionLabel} 오류: ${err?.message ?? '확인 필요'}`,
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-3 text-xs">
      {/* 상단 신규 사원 등록 토글 바 (기본 닫힘 상태) */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleToggleRegisterForm}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white shadow-2xs transition hover:bg-blue-700"
        >
          <UserPlus className="h-3.5 w-3.5" />
          <span>신규 사원 등록</span>
          {isRegisterFormOpen ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>

        {editingTarget && (
          <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
            수정 중: {editingTarget.empName} ({editingTarget.empNo})
          </span>
        )}
      </div>

      {/* 펼쳐졌을 때만 표시되는 사원 등록 / 수정 폼 */}
      {isRegisterFormOpen && (
        <form
          onSubmit={handleSubmit}
          className={`space-y-2.5 rounded-xl border p-3 ${
            editingTarget
              ? 'border-amber-300 bg-amber-50/60'
              : 'border-slate-200 bg-slate-50/70'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-bold text-slate-900">
              {editingTarget ? (
                <>
                  <Pencil className="h-3.5 w-3.5 text-amber-700" />
                  <span>
                    사원 정보 수정 ({editingTarget.empName} · {editingTarget.empNo})
                  </span>
                </>
              ) : (
                <>
                  <UserPlus className="h-3.5 w-3.5 text-blue-600" />
                  <span>신규 사원 입력</span>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={closeAndResetForm}
              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
            >
              <X className="h-3 w-3" />
              닫기
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-700">
                사원번호 *
              </label>
              <input
                type="text"
                placeholder="예: 202612001"
                value={form.empNo}
                onChange={(e) => setForm((p) => ({ ...p, empNo: e.target.value }))}
                className={fieldInputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-700">
                성명 *
              </label>
              <input
                type="text"
                placeholder="예: 홍길동"
                value={form.empName}
                onChange={(e) => setForm((p) => ({ ...p, empName: e.target.value }))}
                className={fieldInputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-700">
                사업장
              </label>
              <input
                type="text"
                placeholder="예: 당진1공장"
                value={form.workplace}
                onChange={(e) => setForm((p) => ({ ...p, workplace: e.target.value }))}
                className={fieldInputClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-700">
                소속부서
              </label>
              <input
                type="text"
                placeholder="예: 생산관리팀"
                value={form.department}
                onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
                className={fieldInputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-700">
                직군
              </label>
              <select
                value={form.jobGroup}
                onChange={(e) => setForm((p) => ({ ...p, jobGroup: e.target.value }))}
                className={fieldInputClass}
              >
                {jobGroupOptions.map((jg) => (
                  <option key={jg} value={jg}>
                    {jg}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-700">
                구분(직책)
              </label>
              <input
                type="text"
                placeholder="예: 매니저, 선임"
                value={form.positionGrade}
                onChange={(e) => setForm((p) => ({ ...p, positionGrade: e.target.value }))}
                className={fieldInputClass}
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className={`inline-flex items-center gap-1 rounded-lg px-3.5 py-1.5 text-xs font-bold text-white shadow-2xs transition disabled:opacity-50 ${
                editingTarget
                  ? 'bg-amber-600 hover:bg-amber-700'
                  : 'bg-blue-600 hover:bg-blue-700'
              }`}
            >
              <Check className="h-3.5 w-3.5" />
              {editingTarget ? '수정 내용 저장' : '신규 사원 저장'}
            </button>
          </div>
        </form>
      )}

      {/* 검색 및 필터 */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="relative">
            <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              placeholder="사번·성명·부서·사업장 검색"
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              className="w-44 rounded-lg border border-slate-300 bg-white py-1 pr-2.5 pl-7 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <select
            value={workplaceFilter}
            onChange={(e) => setWorkplaceFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800"
          >
            <option value="ALL">전체 사업장</option>
            {workplaceOptions.map((wp) => (
              <option key={wp} value={wp}>
                {wp}
              </option>
            ))}
          </select>

          <select
            value={jobGroupFilter}
            onChange={(e) => setJobGroupFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800"
          >
            <option value="ALL">전체 직군</option>
            {jobGroupOptions.map((jg) => (
              <option key={jg} value={jg}>
                {jg}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'ACTIVE' | 'RESIGNED' | 'ALL')
            }
            className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800"
          >
            <option value="ACTIVE">재직자만</option>
            <option value="RESIGNED">퇴사자만</option>
            <option value="ALL">전체(재직+퇴사)</option>
          </select>
        </div>

        <span className="text-[11px] text-slate-500">
          조회 {filteredEmployees.length}명 / 전체 {employees.length}명
        </span>
      </div>

      {/* 고정 폭 사원 목록 테이블 (빈 공간 활용을 위해 높이 확장) */}
      <div className="max-h-[420px] overflow-x-auto overflow-y-auto rounded-xl border border-slate-200">
        <table className="w-full min-w-[534px] table-fixed text-left text-xs">
          <colgroup>
            <col className="w-[75px]" />
            <col className="w-[63px]" />
            <col className="w-[77px]" />
            <col className="w-[99px]" />
            <col className="w-[59px]" />
            <col className="w-[50px]" />
            <col className="w-[111px]" />
          </colgroup>
          <thead className="sticky top-0 bg-slate-50 text-slate-600">
            <tr>
              <th className="px-1 py-2">사원번호</th>
              <th className="px-1 py-2">성명</th>
              <th className="px-1 py-2">사업장</th>
              <th className="px-1 py-2">소속부서</th>
              <th className="px-1 py-2">직군</th>
              <th className="px-1 py-2">상태</th>
              <th className="px-1 py-2 text-right">관리</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 bg-white">
            {filteredEmployees.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-3 py-6 text-center text-slate-400">
                  조건에 맞는 사원이 없습니다.
                </td>
              </tr>
            ) : (
              filteredEmployees.map((emp) => {
                const isActive = emp.isActive !== false
                return (
                  <tr
                    key={emp.id ?? emp.empNo}
                    className={isActive ? 'hover:bg-slate-50' : 'bg-slate-50/80 text-slate-400'}
                  >
                    <td className="truncate px-1 py-2 font-mono text-[11px]" title={emp.empNo}>
                      {emp.empNo}
                    </td>
                    <td className="truncate px-1 py-2 font-semibold text-slate-900" title={emp.empName}>
                      <span className="truncate">{emp.empName}</span>
                      {emp.isFavorite && (
                        <Star className="ml-0.5 inline h-3 w-3 shrink-0 fill-amber-400 text-amber-400" />
                      )}
                    </td>
                    <td className="truncate px-1 py-2" title={emp.workplace || '-'}>
                      {emp.workplace || '-'}
                    </td>
                    <td className="truncate px-1 py-2" title={emp.department || '-'}>
                      {emp.department || '-'}
                    </td>
                    <td className="truncate px-1 py-2" title={emp.jobGroup || '-'}>
                      {emp.jobGroup || '-'}
                    </td>
                    <td className="px-1 py-2">
                      {isActive ? (
                        <span className="inline-block rounded bg-emerald-50 px-1 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                          재직
                        </span>
                      ) : (
                        <span className="inline-block rounded bg-rose-50 px-1 py-0.5 text-[10px] font-semibold text-rose-700 ring-1 ring-rose-200">
                          퇴사
                        </span>
                      )}
                    </td>
                    <td className="px-1 py-2 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(emp)}
                          disabled={saving}
                          className="inline-flex items-center gap-0.5 rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[11px] font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50"
                        >
                          <Pencil className="h-3 w-3" />
                          수정
                        </button>
                        {isActive ? (
                          <button
                            type="button"
                            onClick={() => handleToggleActiveStatus(emp)}
                            disabled={saving}
                            className="inline-flex items-center gap-0.5 rounded border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                          >
                            <UserX className="h-3 w-3" />
                            퇴사
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleToggleActiveStatus(emp)}
                            disabled={saving}
                            className="inline-flex items-center gap-0.5 rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[11px] font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-50"
                          >
                            <RotateCcw className="h-3 w-3" />
                            복구
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default EmployeeRegisterTab