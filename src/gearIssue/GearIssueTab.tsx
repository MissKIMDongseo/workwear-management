import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  SlidersHorizontal,
  ArrowLeftRight,
  Users,
  Pencil,
  Trash2,
  Plus,
  Search,
  Settings2,
  Image as ImageIcon,
  Eye,
  EyeOff,
  ChevronDown,
  ChevronUp,
  X,
  UserCheck,
  Star,
  Download,
  Building2,
  CheckSquare,
  Square,
  Sparkles,
  Download,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import {
  type CategoryKey,
  type EmployeeStatRow,
  type ItemEntry,
  type NoticeState,
  type PendingTxConfirm,
  type PhotoModalState,
  type StockCell,
  type SubGroupKey,
  type TxRecord,
  type TxRecipient,
  type TxTypeKey,
  WORKWEAR_SIZES,
  SHOE_SIZES,
  TX_REASONS,
  UUID_REGEX,
  getKstDateString,
} from '../types/gearInventory'
import { EmployeeRegisterTab } from '../components/EmployeeRegisterTab'

interface EditableSizeRow {
  id?: string
  sizeLabel: string
  sizeOrder: number
  availableQty: number
  repairQty: number
  disposedQty: number
  minQty: number
}

export type JobGroupType = 'PRODUCTION' | 'MANAGEMENT' | string

export interface RegisteredEmployee {
  id?: string
  empNo: string
  empName: string
  workplace: string
  department: string
  jobGroup: JobGroupType
  positionGrade?: string
  sortNo?: number | null
  isFavorite?: boolean
  isActive?: boolean
}

type IssueTargetMode = 'SINGLE' | 'MULTI' | 'GROUP'

// 사원등록 기능 연동 전 테스트용 기본 샘플 데이터 (동명이인 '홍길동' 포함)
const INITIAL_SAMPLE_EMPLOYEES: RegisteredEmployee[] = [
  {
    empNo: 'EMP-101',
    empName: '홍길동',
    workplace: '시화공장',
    department: '생산1팀',
    jobGroup: '생산직',
    isFavorite: false,
    isActive: true,
  },
  {
    empNo: 'EMP-102',
    empName: '홍길동',
    workplace: '당진1공장',
    department: '생산2팀',
    jobGroup: '생산직',
    isFavorite: false,
    isActive: true,
  },
  {
    empNo: 'EMP-201',
    empName: '김민수',
    workplace: '당진1공장',
    department: '경영관리팀',
    jobGroup: '관리직',
    isFavorite: true,
    isActive: true,
  },
  {
    empNo: 'EMP-202',
    empName: '이서연',
    workplace: '시화공장',
    department: '자재·구매팀',
    jobGroup: '관리직',
    isFavorite: false,
    isActive: true,
  },
  {
    empNo: 'EMP-103',
    empName: '박지훈',
    workplace: '당진2공장',
    department: '설비보전팀',
    jobGroup: '생산직',
    isFavorite: false,
    isActive: true,
  },
  {
    empNo: 'EMP-203',
    empName: '최유진',
    workplace: '당진1공장',
    department: '인사총무팀',
    jobGroup: '관리직',
    isFavorite: false,
    isActive: true,
  },
]
  buildEmptySizeQtyMap,
  getKstDateString,
} from '../types/gearInventory'

interface GearIssueTabProps {
  items: ItemEntry[]
  setItems: React.Dispatch<React.SetStateAction<ItemEntry[]>>
  txs: TxRecord[]
  setTxs: React.Dispatch<React.SetStateAction<TxRecord[]>>
  dbConnected: boolean
  selectedItemId: string
  setSelectedItemId: React.Dispatch<React.SetStateAction<string>>
  selectedSize: string
  setSelectedSize: React.Dispatch<React.SetStateAction<string>>
  onNotice: (nextNotice: NoticeState | null) => void
  onOpenPhotoModal: (modal: PhotoModalState) => void
  onRequestDeleteItem: (item: ItemEntry) => void
  onRequestDeleteTx: (tx: TxRecord) => void
  onRequestConfirmTx: (confirm: PendingTxConfirm) => void
  txResetSignal: number
  deletedItemIdSignal: string | null
  deletedTxIdSignal: string | null
}

const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white/90 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none'

function buildDefaultEditableSizes(cat: CategoryKey): EditableSizeRow[] {
  const baseSizes = cat === 'WORKWEAR' ? WORKWEAR_SIZES : SHOE_SIZES
  return baseSizes.map((s) => ({
    sizeLabel: s.label,
    sizeOrder: s.order,
    availableQty: 0,
    repairQty: 0,
    disposedQty: 0,
    minQty: 3,
  }))
}

function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value)
  const safe = /^[=+\-@]/.test(str) ? `'${str}` : str
  return `"${safe.replaceAll('"', '""')}"`
}

function triggerExcelCompatibleCsvDownload(filename: string, headers: string[], rows: unknown[][]) {
  const csvBody = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ].join('\r\n')
  const blob = new Blob(['\uFEFF' + csvBody], { type: 'text/csv;charset=utf-8;' })
function escapeCsvCell(value: string | number | null | undefined): string {
  const str = String(value ?? '')
  if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

function downloadExcelCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const csvLines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ]
  const csvContent = '\uFEFF' + csvLines.join('\r\n')
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.setAttribute('download', filename)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

function isManagementJobGroup(jobGroup: string | undefined): boolean {
  const normalized = (jobGroup ?? '').trim().toUpperCase()
  return normalized === '관리직' || normalized === 'MANAGEMENT'
}

export function GearIssueTab({
  items,
  setItems,
  txs,
  setTxs,
  dbConnected,
  selectedItemId,
  setSelectedItemId,
  selectedSize,
  setSelectedSize,
  onNotice,
  onOpenPhotoModal,
  onRequestDeleteItem,
  onRequestDeleteTx,
  onRequestConfirmTx,
  txResetSignal,
  deletedItemIdSignal,
  deletedTxIdSignal,
}: GearIssueTabProps) {
  // 현황표 필터: 작업복 / 안전화 분리 (기본값 'WORKWEAR'), 0 재고 숨기기 기본 활성
  const [categoryFilter, setCategoryFilter] = useState<CategoryKey>('WORKWEAR')
  const [itemFilterId, setItemFilterId] = useState<string>('ALL')
  const [itemSearch, setItemSearch] = useState<string>('')
  const [hideZeroStock, setHideZeroStock] = useState<boolean>(true)

  // 품목 등록 · 수정 · 삭제 관리 상태
  const [showItemManager, setShowItemManager] = useState(false)
  const [editingItemId, setEditingItemId] = useState<string | null>(null)
  const [formCategory, setFormCategory] = useState<CategoryKey>('WORKWEAR')
  const [formSubGroup, setFormSubGroup] = useState<SubGroupKey>('EXTRA')
  const [formItemCode, setFormItemCode] = useState('')
  const [formItemName, setFormItemName] = useState('')
  const [formImageUrl, setFormImageUrl] = useState('')

  const [editableSizes, setEditableSizes] = useState<EditableSizeRow[]>(() =>
    buildDefaultEditableSizes('WORKWEAR')
  )
  const [newSizeLabel, setNewSizeLabel] = useState('')
  const [newSizeOrder, setNewSizeOrder] = useState<string>('')

  // 사원 영역 탭 ('STATS': 지급 빈도 집계, 'REGISTER': 사원 등록/수정/퇴사 관리)
  const [employeeTab, setEmployeeTab] = useState<'STATS' | 'REGISTER'>('STATS')
  const [registeredEmployees, setRegisteredEmployees] = useState<RegisteredEmployee[]>(
    INITIAL_SAMPLE_EMPLOYEES

  const [sizeQtyMap, setSizeQtyMap] = useState<Record<string, number>>(() =>
    buildEmptySizeQtyMap('WORKWEAR')

  )

  // 처리 이력 관리 모드
  const [txManageMode, setTxManageMode] = useState(false)

  // 지급 · 입고 폼 상태 (한국 시간 기준 오늘 날짜)
  const [txType, setTxType] = useState<TxTypeKey>('ISSUE')
  const [issueTargetMode, setIssueTargetMode] = useState<IssueTargetMode>('SINGLE')
  const [txDate, setTxDate] = useState<string>(() => getKstDateString())
  const [reason, setReason] = useState(TX_REASONS.ISSUE[0])
  const [empKeyword, setEmpKeyword] = useState('')
  const [empNo, setEmpNo] = useState('')
  const [empName, setEmpName] = useState('')
  const [empDept, setEmpDept] = useState('')
  const [selectedEmpNos, setSelectedEmpNos] = useState<string[]>([])
  const [recipientSizeOverrides, setRecipientSizeOverrides] = useState<Record<string, string>>({})
  const [batchWorkplace, setBatchWorkplace] = useState<string>('ALL')
  const [batchDepartment, setBatchDepartment] = useState<string>('ALL')
  const [txDate, setTxDate] = useState<string>(() => getKstDateString())
  const [reason, setReason] = useState(TX_REASONS.ISSUE[0])
  const [empNo, setEmpNo] = useState('')
  const [empName, setEmpName] = useState('')
  const [qty, setQty] = useState<number>(1)
  const [statusNote, setStatusNote] = useState('지급완료')
  const [memo, setMemo] = useState('')

  const [empSearch, setEmpSearch] = useState('')
  const [selectedEmpStatKey, setSelectedEmpStatKey] = useState<string | null>(null)

  const selectedItem = useMemo(
    () => items.find((i) => i.id === selectedItemId) ?? items[0],
    [items, selectedItemId]
  )

  const currentStockCell = useMemo(
    () =>
      selectedItem?.stocks.find((s) => s.sizeLabel === selectedSize) ?? selectedItem?.stocks[0],
    [selectedItem, selectedSize]
  )

  // 사번별 최근 지급(ISSUE) 사이즈 맵 (현재 선택 품목 우선, 없으면 같은 분류의 최근 지급 사이즈)
  const latestIssuedSizeByEmpNo = useMemo(() => {
    const exactItemMap = new Map<string, { date: string; sizeLabel: string }>()
    const categoryMap = new Map<string, { date: string; sizeLabel: string }>()
    const availableSizeSet = new Set(
      (selectedItem?.stocks ?? []).map((s) => s.sizeLabel.trim())
    )

    for (const t of txs) {
      if (t.txType !== 'ISSUE') continue
      const cleanEmpNo = t.empNo.trim()
      const cleanSize = t.sizeLabel.trim()
      if (!cleanEmpNo || !cleanSize) continue
      if (availableSizeSet.size > 0 && !availableSizeSet.has(cleanSize)) continue

      const kstDate = getKstDateString(t.txDate)

      if (
        selectedItem &&
        (t.itemId === selectedItem.id ||
          t.itemName.trim().toLowerCase() === selectedItem.itemName.trim().toLowerCase())
      ) {
        const prevExact = exactItemMap.get(cleanEmpNo)
        if (!prevExact || kstDate >= prevExact.date) {
          exactItemMap.set(cleanEmpNo, { date: kstDate, sizeLabel: cleanSize })
        }
      }

      if (selectedItem && t.category === selectedItem.category) {
        const prevCat = categoryMap.get(cleanEmpNo)
        if (!prevCat || kstDate >= prevCat.date) {
          categoryMap.set(cleanEmpNo, { date: kstDate, sizeLabel: cleanSize })
        }
      }
    }

    const result = new Map<string, { sizeLabel: string; fromHistory: boolean }>()
    const allEmpNos = new Set([...exactItemMap.keys(), ...categoryMap.keys()])
    for (const no of allEmpNos) {
      const exact = exactItemMap.get(no)
      const cat = categoryMap.get(no)
      const chosen = exact ?? cat
      if (chosen) {
        result.set(no, { sizeLabel: chosen.sizeLabel, fromHistory: true })
      }
    }
    return result
  }, [txs, selectedItem])

  // Supabase public.employees 테이블에서 사원 목록 조회
  useEffect(() => {
    if (!dbConnected) {
      setRegisteredEmployees(INITIAL_SAMPLE_EMPLOYEES)
      return
    }

    let cancelled = false

    const loadEmployees = async () => {
      try {
        const { data, error } = await supabase
          .from('employees')
          .select(
            'id, emp_no, emp_name, workplace, department, job_group, position_grade, sort_no, is_favorite, is_active'
          )
          .order('sort_no', { ascending: true, nullsFirst: false })
          .order('emp_no', { ascending: true })

        if (error) throw error
        if (cancelled) return

        if (Array.isArray(data) && data.length > 0) {
          const mapped: RegisteredEmployee[] = data.map((row: any) => ({
            id: row.id ? String(row.id) : undefined,
            empNo: String(row.emp_no ?? '').trim(),
            empName: String(row.emp_name ?? '').trim(),
            workplace: String(row.workplace ?? '').trim(),
            department: String(row.department ?? '').trim(),
            jobGroup: String(row.job_group ?? '').trim(),
            positionGrade: row.position_grade ? String(row.position_grade).trim() : '',
            sortNo:
              row.sort_no === null || row.sort_no === undefined ? null : Number(row.sort_no),
            isFavorite: Boolean(row.is_favorite),
            isActive: row.is_active === false ? false : true,
          }))
          setRegisteredEmployees(mapped)
        }
      } catch (err: any) {
        if (!cancelled) {
          onNotice({
            ok: false,
            msg: `사원 목록 DB 조회 오류: ${err?.message ?? '확인 필요'}`,
          })
        }
      }
    }

    void loadEmployees()
    return () => {
      cancelled = true
    }
  }, [dbConnected, onNotice])

  const resetItemForm = useCallback((cat: CategoryKey = 'WORKWEAR') => {
    setEditingItemId(null)
    setFormCategory(cat)
    setFormSubGroup(cat === 'SAFETY_SHOE' ? 'MODEL' : 'EXTRA')
    setFormItemCode('')
    setFormItemName('')
    setFormImageUrl('')
    setEditableSizes(buildDefaultEditableSizes(cat))
    setNewSizeLabel('')
    setNewSizeOrder('')
    setSizeQtyMap(buildEmptySizeQtyMap(cat))
  }, [])

  // 부모에서 지급·입고 등록 완료 신호가 오면 입력칸 초기화
  useEffect(() => {
    if (txResetSignal === 0) return
    setTxDate(getKstDateString())
    setEmpKeyword('')
    setEmpNo('')
    setEmpName('')
    setEmpDept('')
    setSelectedEmpNos([])
    setRecipientSizeOverrides({})
    setEmpNo('')
    setEmpName('')
    setQty(1)
    setMemo('')
  }, [txResetSignal])

  // 부모에서 품목 삭제가 완료되면 로컬 선택/수정 상태 정리
  useEffect(() => {
    if (!deletedItemIdSignal) return
    if (editingItemId === deletedItemIdSignal) {
      resetItemForm(formCategory)
    }
    if (itemFilterId === deletedItemIdSignal) {
      setItemFilterId('ALL')
    }
  }, [deletedItemIdSignal, editingItemId, formCategory, itemFilterId, resetItemForm])

  // 부모에서 거래 이력 삭제가 완료되면 펼쳐진 사원 상세 목록 동기화
  useEffect(() => {
    if (!deletedTxIdSignal || !selectedEmpStatKey) return
    const stillHasTx = txs.some(
      (t) =>
        t.txType === 'ISSUE' &&
        `${t.empNo.trim().toLowerCase()}::${t.empName.trim().toLowerCase()}` === selectedEmpStatKey
    )
    if (!stillHasTx) {
      setSelectedEmpStatKey(null)
    }
  }, [deletedTxIdSignal, selectedEmpStatKey, txs])

  const activeEmployees = useMemo(
    () => registeredEmployees.filter((emp) => emp.isActive !== false),
    [registeredEmployees]
  )

  const batchWorkplaceOptions = useMemo(() => {
    const set = new Set<string>()
    for (const emp of activeEmployees) {
      const wp = emp.workplace?.trim()
      if (wp) set.add(wp)
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [activeEmployees])

  const batchDepartmentOptions = useMemo(() => {
    const set = new Set<string>()
    for (const emp of activeEmployees) {
      if (batchWorkplace !== 'ALL' && emp.workplace.trim() !== batchWorkplace) continue
      const dept = emp.department?.trim()
      if (dept) set.add(dept)
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [activeEmployees, batchWorkplace])

  const groupMatchedEmployees = useMemo(() => {
    if (batchWorkplace === 'ALL' && batchDepartment === 'ALL') return []
    return activeEmployees.filter((emp) => {
      if (batchWorkplace !== 'ALL' && emp.workplace.trim() !== batchWorkplace) return false
      if (batchDepartment !== 'ALL' && emp.department.trim() !== batchDepartment) return false
      return true
    })
  }, [activeEmployees, batchWorkplace, batchDepartment])

  // 재직 사원 대상 검색 (입고 모드 시 관리직만 표시 + 즐겨찾기 상단 정렬)
  const filteredEmployeeCandidates = useMemo(() => {
    const q = empKeyword.trim().toLowerCase()
    const roleFiltered =
      txType === 'INBOUND'
        ? activeEmployees.filter((emp) => isManagementJobGroup(emp.jobGroup))
        : activeEmployees

    const base = !q
      ? roleFiltered
      : roleFiltered.filter(
          (emp) =>
            emp.empNo.toLowerCase().includes(q) ||
            emp.empName.toLowerCase().includes(q) ||
            emp.workplace.toLowerCase().includes(q) ||
            emp.department.toLowerCase().includes(q) ||
            emp.jobGroup.toLowerCase().includes(q)
        )

    return [...base].sort((a, b) => {
      if (txType === 'INBOUND') {
        const favDiff = Number(Boolean(b.isFavorite)) - Number(Boolean(a.isFavorite))
        if (favDiff !== 0) return favDiff
      }
      return a.empNo.localeCompare(b.empNo)
    })
  }, [activeEmployees, empKeyword, txType])

  const resolveRecipientSize = useCallback(
    (cleanEmpNo: string) => {
      const overridden = recipientSizeOverrides[cleanEmpNo]
      if (overridden) return overridden
      const hist = latestIssuedSizeByEmpNo.get(cleanEmpNo)
      if (hist?.sizeLabel) return hist.sizeLabel
      return selectedSize || selectedItem?.stocks[0]?.sizeLabel || ''
    },
    [recipientSizeOverrides, latestIssuedSizeByEmpNo, selectedSize, selectedItem]
  )

  // 현재 지급/입고 대상 사원 목록 계산 (사원별 사이즈 포함)
  const effectiveRecipients = useMemo<TxRecipient[]>(() => {
    if (txType === 'INBOUND' || issueTargetMode === 'SINGLE') {
      if (!empNo.trim() || !empName.trim()) return []
      const cleanNo = empNo.trim()
      return [
        {
          empNo: cleanNo,
          empName: empName.trim(),
          department: empDept.trim(),
          sizeLabel: selectedSize || selectedItem?.stocks[0]?.sizeLabel || '',
        },
      ]
    }

    if (issueTargetMode === 'MULTI') {
      const pickedSet = new Set(selectedEmpNos.map((no) => no.trim()).filter(Boolean))
      return activeEmployees
        .filter((emp) => pickedSet.has(emp.empNo.trim()))
        .map((emp) => {
          const cleanNo = emp.empNo.trim()
          return {
            empNo: cleanNo,
            empName: emp.empName,
            department: emp.department,
            workplace: emp.workplace,
            sizeLabel: resolveRecipientSize(cleanNo),
          }
        })
    }

    // issueTargetMode === 'GROUP' (공장·부서 일괄)
    return groupMatchedEmployees.map((emp) => {
      const cleanNo = emp.empNo.trim()
      return {
        empNo: cleanNo,
        empName: emp.empName,
        department: emp.department,
        workplace: emp.workplace,
        sizeLabel: resolveRecipientSize(cleanNo),
      }
    })
  }, [
    txType,
    issueTargetMode,
    empNo,
    empName,
    empDept,
    selectedEmpNos,
    activeEmployees,
    groupMatchedEmployees,
    resolveRecipientSize,
    selectedSize,
    selectedItem,
  ])

  const totalRequiredQty = useMemo(() => {
    const safeUnitQty = Math.max(1, Number(qty) || 1)
    if (txType === 'INBOUND' || issueTargetMode === 'SINGLE') {
      return safeUnitQty
    }
    return effectiveRecipients.length * safeUnitQty
  }, [txType, issueTargetMode, effectiveRecipients.length, qty])

  // 사이즈별 필요 수량 집계 (다중/일괄 지급 재고 검증용)
  const requiredQtyBySize = useMemo(() => {
    const map = new Map<string, number>()
    const safeUnitQty = Math.max(1, Number(qty) || 1)
    for (const rec of effectiveRecipients) {
      const sz = (rec.sizeLabel || selectedSize || '').trim()
      if (!sz) continue
      map.set(sz, (map.get(sz) ?? 0) + safeUnitQty)
    }
    return map
  }, [effectiveRecipients, qty, selectedSize])

  const handleSetRecipientSize = (cleanEmpNo: string, nextSizeLabel: string) => {
    setRecipientSizeOverrides((prev) => ({
      ...prev,
      [cleanEmpNo]: nextSizeLabel,
    }))
  }

  // 현재 기준 사이즈(selectedSize)를 모든 다중/일괄 대상 사원에 일괄 적용
  const handleApplyCurrentSizeToAllRecipients = () => {
    const targetSize = selectedSize || selectedItem?.stocks[0]?.sizeLabel
    if (!targetSize || effectiveRecipients.length === 0) return

    setRecipientSizeOverrides((prev) => {
      const next = { ...prev }
      for (const rec of effectiveRecipients) {
        next[rec.empNo.trim()] = targetSize
      }
      return next
    })
    onNotice({
      ok: true,
      msg: `대상 ${effectiveRecipients.length}명의 사이즈를 '${targetSize}'로 일괄 설정했습니다. (개별 수정 가능)`,
    })
  }

  const handleToggleFavoriteEmployee = async (
    e: React.MouseEvent<HTMLButtonElement>,
    targetEmpNo: string
  ) => {
    e.stopPropagation()
    if (txType !== 'INBOUND') return

    const targetEmp = registeredEmployees.find((emp) => emp.empNo === targetEmpNo)
    if (!targetEmp) return
    const nextFav = !Boolean(targetEmp.isFavorite)

    setRegisteredEmployees((prev) =>
      prev.map((emp) => (emp.empNo === targetEmpNo ? { ...emp, isFavorite: nextFav } : emp))
    )

    if (dbConnected) {
      try {
        const query = supabase.from('employees').update({ is_favorite: nextFav })
        const { error } =
          targetEmp.id && UUID_REGEX.test(targetEmp.id)
            ? await query.eq('id', targetEmp.id)
            : await query.eq('emp_no', targetEmpNo)
        if (error) throw error
      } catch (err: any) {
        onNotice({
          ok: false,
          msg: `즐겨찾기 DB 저장 오류: ${err?.message ?? '확인 필요'}`,
        })
      }
    }
  }

  const handleSelectEmployee = (emp: RegisteredEmployee) => {
    const cleanNo = emp.empNo.trim()
    if (txType === 'ISSUE' && issueTargetMode === 'MULTI') {
      setSelectedEmpNos((prev) => {
        const normalizedPrev = prev.map((n) => n.trim()).filter(Boolean)
        return normalizedPrev.includes(cleanNo)
          ? normalizedPrev.filter((no) => no !== cleanNo)
          : Array.from(new Set([...normalizedPrev, cleanNo]))
      })
      return
    }
    setEmpNo(cleanNo)
    setEmpName(emp.empName)
    setEmpDept(emp.department)
    setEmpKeyword(emp.empName)
  }

  const handleToggleSelectAllFiltered = () => {
    const candidateNos = filteredEmployeeCandidates.map((emp) => emp.empNo.trim()).filter(Boolean)
    const normalizedSelected = selectedEmpNos.map((n) => n.trim())
    const allChecked =
      candidateNos.length > 0 && candidateNos.every((no) => normalizedSelected.includes(no))

    if (allChecked) {
      setSelectedEmpNos(normalizedSelected.filter((no) => !candidateNos.includes(no)))
    } else {
      setSelectedEmpNos(Array.from(new Set([...normalizedSelected, ...candidateNos])))
    }
  }

  const handleClearSelectedEmployee = () => {
    setEmpNo('')
    setEmpName('')
    setEmpDept('')
    setEmpKeyword('')
    setSelectedEmpNos([])
    setRecipientSizeOverrides({})
  }

  const startEditItem = (item: ItemEntry) => {
    setEditingItemId(item.id)
    setFormCategory(item.category)
    setFormSubGroup(item.category === 'SAFETY_SHOE' ? 'MODEL' : item.subGroup)
    setFormItemCode(item.itemCode)
    setFormItemName(item.itemName)
    setFormImageUrl(item.imageUrl ?? '')

    const mappedSizes: EditableSizeRow[] =
      item.stocks.length > 0
        ? [...item.stocks]
            .sort((a, b) => a.sizeOrder - b.sizeOrder)
            .map((s) => ({
              id: s.id,
              sizeLabel: s.sizeLabel,
              sizeOrder: s.sizeOrder,
              availableQty: s.availableQty,
              repairQty: s.repairQty,
              disposedQty: s.disposedQty,
              minQty: s.minQty,
            }))
        : buildDefaultEditableSizes(item.category)

    setEditableSizes(mappedSizes)
    setNewSizeLabel('')
    setNewSizeOrder('')
    setShowItemManager(true)
    onNotice({
      ok: true,
      msg: `'${item.itemName}' 수정 모드입니다. 품목 정보, 사이즈별 재고, 개별 사이즈 추가/삭제 후 [수정 저장]을 눌러주세요.`,
    setShowItemManager(true)
    onNotice({
      ok: true,
      msg: `'${item.itemName}' 수정 모드로 전환되었습니다. 상단 강조 박스에서 수정 후 [수정 저장]을 눌러주세요.`,
    })
  }

  const handleCategoryFormChange = (nextCat: CategoryKey) => {
    setFormCategory(nextCat)
    if (nextCat === 'SAFETY_SHOE') {
      setFormSubGroup('MODEL')
    } else if (formSubGroup === 'MODEL') {
      setFormSubGroup('EXTRA')
    }
    if (!editingItemId) {
      setEditableSizes(buildDefaultEditableSizes(nextCat))
    }
  }

  const handleEditableSizeQtyChange = (index: number, rawVal: string) => {
    const parsed = Math.max(0, Math.floor(Number(rawVal) || 0))
    setEditableSizes((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, availableQty: parsed } : row))
    )
  }

  const handleAddCustomSize = () => {
    const trimmedLabel = newSizeLabel.trim()
    if (!trimmedLabel) {
      onNotice({ ok: false, msg: '추가할 사이즈명을 입력해 주세요. (예: 3XL, 285)' })
      return
    }

    const exists = editableSizes.some(
      (s) => s.sizeLabel.trim().toLowerCase() === trimmedLabel.toLowerCase()
    )
    if (exists) {
      onNotice({ ok: false, msg: `'${trimmedLabel}' 사이즈는 이미 목록에 있습니다.` })
      return
    }

    const parsedOrder =
      newSizeOrder.trim() !== '' && !Number.isNaN(Number(newSizeOrder))
        ? Math.floor(Number(newSizeOrder))
        : (editableSizes.reduce((max, s) => Math.max(max, s.sizeOrder), 0) || 0) + 1

    setEditableSizes((prev) =>
      [
        ...prev,
        {
          sizeLabel: trimmedLabel,
          sizeOrder: parsedOrder,
          availableQty: 0,
          repairQty: 0,
          disposedQty: 0,
          minQty: 3,
        },
      ].sort((a, b) => a.sizeOrder - b.sizeOrder)
    )
    setNewSizeLabel('')
    setNewSizeOrder('')
    onNotice({ ok: true, msg: `'${trimmedLabel}' 사이즈가 목록에 추가되었습니다.` })
  }

  const handleRemoveEditableSize = (index: number) => {
    const target = editableSizes[index]
    if (!target) return
    if (editableSizes.length <= 1) {
      onNotice({ ok: false, msg: '최소 1개 이상의 사이즈는 남겨 두어야 합니다.' })
      return
    }
    setEditableSizes((prev) => prev.filter((_, idx) => idx !== index))
    onNotice({ ok: true, msg: `'${target.sizeLabel}' 사이즈가 목록에서 제거되었습니다.` })
      setSizeQtyMap(buildEmptySizeQtyMap(nextCat))
    }
  }

  const handleSizeQtyChange = (sizeLabel: string, rawVal: string) => {
    const parsed = Math.max(0, Math.floor(Number(rawVal) || 0))
    setSizeQtyMap((prev) => ({ ...prev, [sizeLabel]: parsed }))
  }

  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      onNotice({ ok: false, msg: '이미지 파일만 선택해 주세요.' })
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setFormImageUrl(reader.result)
      }
    }
    reader.readAsDataURL(file)
  }

  const openItemPhotoPopup = (item: ItemEntry) => {
    if (!item.imageUrl) {
      onNotice({
        ok: false,
        msg: `'${item.itemName}' 품목에는 등록된 제품 사진(image_url)이 없습니다. 품목 관리에서 추가해 주세요.`,
      })
      return
    }
    onOpenPhotoModal({
      title: `[${item.category === 'WORKWEAR' ? '작업복' : '안전화'}] ${item.itemName}`,
      subtitle: `품번/코드: ${item.itemCode} · 단위: ${item.unit}`,
      imageUrl: item.imageUrl,
    })
  }

  const selectedItem = useMemo(
    () => items.find((i) => i.id === selectedItemId) ?? items[0],
    [items, selectedItemId]
  )

  const currentStockCell = useMemo(
    () =>
      selectedItem?.stocks.find((s) => s.sizeLabel === selectedSize) ?? selectedItem?.stocks[0],
    [selectedItem, selectedSize]
  )

  // 작업복 / 안전화 분류 필터 적용
  const categoryFilteredItems = useMemo(
    () => items.filter((item) => item.category === categoryFilter),
    [items, categoryFilter]
  )

  // 품목 선택 + 검색어 필터 적용
  const visibleItems = useMemo(() => {
    const q = itemSearch.trim().toLowerCase()
    return categoryFilteredItems.filter((item) => {
      if (itemFilterId !== 'ALL' && item.id !== itemFilterId) return false
      if (!q) return true
      return (
        item.itemName.toLowerCase().includes(q) || item.itemCode.toLowerCase().includes(q)
      )
    })
  }, [categoryFilteredItems, itemFilterId, itemSearch])

  // 전체 사이즈 행 목록
  const allMatrixRows = useMemo(() => {
    const map = new Map<string, { sizeLabel: string; sizeOrder: number }>()
    for (const item of visibleItems) {
      for (const s of item.stocks) {
        if (!map.has(s.sizeLabel)) {
          map.set(s.sizeLabel, { sizeLabel: s.sizeLabel, sizeOrder: s.sizeOrder })
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => a.sizeOrder - b.sizeOrder)
  }, [visibleItems])

  // hideZeroStock이 true일 때는 표시 품목 기준 가용재고 합계가 0인 사이즈 행 숨김
  const matrixRows = useMemo(() => {
    if (!hideZeroStock) return allMatrixRows
    return allMatrixRows.filter((row) =>
      visibleItems.some((item) => {
        const cell = item.stocks.find((s) => s.sizeLabel === row.sizeLabel)
        return (cell?.availableQty ?? 0) > 0
      })
    )
  }, [allMatrixRows, hideZeroStock, visibleItems])

  const hiddenZeroRowCount = Math.max(0, allMatrixRows.length - matrixRows.length)

  // 재고 0인 항목(가용재고 0인 품목/사이즈 조합) 제외 엑셀 다운로드
  const handleExportNonZeroStockExcel = () => {
    const headers = ['분류', '품목명', '품목코드', '단위', '사이즈', '가용재고']
    const exportRows: unknown[][] = []
    for (const item of categoryFilteredItems) {
      const catLabel = item.category === 'WORKWEAR' ? '작업복' : '안전화'
      for (const s of [...item.stocks].sort((a, b) => a.sizeOrder - b.sizeOrder)) {
        if (s.availableQty > 0) {
          exportRows.push([
            catLabel,
            item.itemName,
            item.itemCode,
            item.unit,
            s.sizeLabel,
            s.availableQty,
  // 품목 · 사이즈별 재고 현황표 — 0재고 제외 엑셀 내려받기
  const handleDownloadNonZeroStockExcel = () => {
    const headers = ['분류', '품목코드', '품목명', '사이즈', '가용재고', '단위']
    const rows: (string | number)[][] = []

    for (const item of visibleItems) {
      const catLabel = item.category === 'WORKWEAR' ? '작업복' : '안전화'
      const sortedStocks = [...item.stocks].sort((a, b) => a.sizeOrder - b.sizeOrder)
      for (const cell of sortedStocks) {
        if (cell.availableQty > 0) {
          rows.push([
            catLabel,
            item.itemCode,
            item.itemName,
            cell.sizeLabel,
            cell.availableQty,
            item.unit,
          ])
        }
      }
    }
    const dateStr = getKstDateString()
    const prefix = categoryFilter === 'WORKWEAR' ? '작업복' : '안전화'
    triggerExcelCompatibleCsvDownload(`${prefix}_재고0제외_${dateStr}.csv`, headers, exportRows)
    onNotice({
      ok: true,
      msg: `재고 0인 항목을 제외한 ${prefix} 재고 목록(${exportRows.length}건)을 다운로드했습니다.`,
    })
  }

  // 최근 처리 이력 엑셀 다운로드
  const handleExportTransactionsExcel = () => {
    const headers = [
      '처리일자(KST)',
      '구분',
      '사원번호',
      '사원명',
      '품목명',
      '사이즈',
      '수량',
      '사유',
      '상태',
      '메모',
    ]
    const exportRows = txs.map((t) => [
      getKstDateString(t.txDate),
      t.txType === 'ISSUE' ? '지급' : '입고',
      t.empNo,
      t.empName,
      t.itemName,
      t.sizeLabel,
      t.qty,
      t.reason,
      t.statusNote ?? '',
      t.memo ?? '',
    ])
    const dateStr = getKstDateString()
    triggerExcelCompatibleCsvDownload(`지급입고_처리이력_${dateStr}.csv`, headers, exportRows)
    onNotice({
      ok: true,
      msg: `최근 처리 이력 ${exportRows.length}건을 다운로드했습니다.`,

    if (rows.length === 0) {
      onNotice({
        ok: false,
        msg: '현재 조건에서 가용재고가 0보다 큰 품목·사이즈 데이터가 없습니다.',
      })
      return
    }

    const today = getKstDateString()
    const catName = categoryFilter === 'WORKWEAR' ? '작업복' : '안전화'
    downloadExcelCsv(`재고현황_${catName}_0재고제외_${today}.csv`, headers, rows)
    onNotice({
      ok: true,
      msg: `0재고 제외 재고 현황 (${rows.length}건) 엑셀 파일을 내려받았습니다.`,
    })
  }

  // 최근 처리 이력 — 엑셀 내려받기 (날짜, 사원이름, 사원번호, 품목, 수량, 비고)
  const handleDownloadRecentTxExcel = () => {
    if (txs.length === 0) {
      onNotice({
        ok: false,
        msg: '내려받을 최근 처리 이력이 없습니다.',
      })
      return
    }

    const headers = ['날짜', '사원이름', '사원번호', '품목', '수량', '비고']
    const rows: (string | number)[][] = txs.map((t) => {
      const typeLabel = t.txType === 'ISSUE' ? '지급' : '입고'
      const itemWithSize = t.sizeLabel ? `${t.itemName} (${t.sizeLabel})` : t.itemName
      const noteParts = [
        `[${typeLabel}]`,
        t.reason,
        t.statusNote && t.statusNote !== t.reason ? t.statusNote : '',
        t.memo ? `메모: ${t.memo}` : '',
      ].filter(Boolean)

      return [
        getKstDateString(t.txDate),
        t.empName || '-',
        t.empNo || '-',
        itemWithSize,
        t.qty,
        noteParts.join(' / '),
      ]
    })

    const today = getKstDateString()
    downloadExcelCsv(`최근처리이력_${today}.csv`, headers, rows)
    onNotice({
      ok: true,
      msg: `최근 처리 이력 (${rows.length}건) 엑셀 파일을 내려받았습니다.`,
    })
  }

  // 사원번호 + 사원명이 같으면 한 행으로 누적 집계 및 지급 상세 내역 수집
  const employeeStats = useMemo<EmployeeStatRow[]>(() => {
    const computedMap = new Map<string, EmployeeStatRow>()

    for (const t of txs) {
      if (t.txType !== 'ISSUE') continue
      const cleanNo = t.empNo.trim()
      const cleanName = t.empName.trim()
      if (!cleanNo || !cleanName) continue

      const key = `${cleanNo.toLowerCase()}::${cleanName.toLowerCase()}`
      const kstTxDate = getKstDateString(t.txDate)

      const existing = computedMap.get(key) ?? {
        key,
        empNo: cleanNo,
        empName: cleanName,
        issueCount: 0,
        exchangeCount: 0,
        totalFreq: 0,
        totalQty: 0,
        lastDate: kstTxDate,
        details: [],
      }

      existing.issueCount += 1
      existing.totalFreq += 1
      existing.totalQty += t.qty
      existing.details.push({ ...t, txDate: kstTxDate })

      if (kstTxDate >= existing.lastDate) existing.lastDate = kstTxDate
      computedMap.set(key, existing)
    }

    const q = empSearch.trim().toLowerCase()
    return Array.from(computedMap.values())
      .map((row) => ({
        ...row,
        details: [...row.details].sort((a, b) => b.txDate.localeCompare(a.txDate)),
      }))
      .filter((row) =>
        !q
          ? true
          : row.empNo.toLowerCase().includes(q) || row.empName.toLowerCase().includes(q)
      )
      .sort((a, b) => b.totalFreq - a.totalFreq || b.issueCount - a.issueCount)
  }, [txs, empSearch])

  const selectedEmployeeStat = useMemo(
    () => employeeStats.find((row) => row.key === selectedEmpStatKey) ?? null,
    [employeeStats, selectedEmpStatKey]
  )

  const handleCellClick = (item: ItemEntry, sizeLabel: string) => {
    setSelectedItemId(item.id)
    setSelectedSize(sizeLabel)
    onNotice({
      ok: true,
      msg: `선택됨: [${item.category === 'WORKWEAR' ? '작업복' : '안전화'}] ${item.itemName} (${sizeLabel})`,
    })
  }

  const handleTxTypeChange = (nextType: TxTypeKey) => {
    setTxType(nextType)
    setReason(TX_REASONS[nextType][0])
    setStatusNote(nextType === 'ISSUE' ? '지급완료' : '입고완료')
    if (nextType === 'INBOUND') {
      setIssueTargetMode('SINGLE')
      setSelectedEmpNos([])
      setRecipientSizeOverrides({})
      if (empNo && !isManagementJobGroup(registeredEmployees.find((e) => e.empNo.trim() === empNo.trim())?.jobGroup)) {
        setEmpNo('')
        setEmpName('')
        setEmpDept('')
      }
    }
  }

  const computeNextStockQty = (cell: StockCell, targetQty: number, targetType: TxTypeKey) => {
    const nextAvail =
      targetType === 'ISSUE'
        ? Math.max(0, cell.availableQty - targetQty)
        : cell.availableQty + targetQty
    return {
      availableQty: nextAvail,
      repairQty: cell.repairQty,
      disposedQty: cell.disposedQty,
    }
  }

  const handleTxFormSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onNotice(null)

    const trimmedEmpNo = empNo.trim()
    const trimmedEmpName = empName.trim()

    if (!trimmedEmpNo || !trimmedEmpName) {
      onNotice({
        ok: false,
        msg: '지급 · 입고 등록 시 사원번호와 사원명을 모두 입력해 주세요. (등록 잠금)',
      })
      return
    }

    if (!selectedItem || !currentStockCell) {
      onNotice({
        ok: false,
        msg: '등록된 품목 또는 사이즈 재고가 없습니다. 먼저 품목을 등록해 주세요.',
      })
      return
    }
    if (qty < 1) {
      onNotice({ ok: false, msg: '1인당 지급/입고 수량은 1 이상이어야 합니다.' })
      return
    }

    // 입고 또는 지급 단일 선택
    if (txType === 'INBOUND' || issueTargetMode === 'SINGLE') {
      const trimmedEmpNo = empNo.trim()
      const trimmedEmpName = empName.trim()

      if (!trimmedEmpNo || !trimmedEmpName) {
        onNotice({
          ok: false,
          msg:
            txType === 'INBOUND'
              ? '관리직 사원 검색 후 목록에서 담당자(동명이인 시 사번 확인)를 선택해 주세요.'
              : '사원 검색 후 목록에서 사원(동명이인 시 사번 확인)을 선택해 주세요.',
        })
        return
      }

      if (txType === 'ISSUE' && currentStockCell.availableQty < qty) {
        onNotice({
          ok: false,
          msg: `가용 재고가 부족합니다. (${selectedItem.itemName} ${selectedSize} 현재 ${currentStockCell.availableQty}${selectedItem.unit})`,
        })
        return
      }

      const normalizedDate = getKstDateString(txDate)
      const nextQuantities = computeNextStockQty(currentStockCell, qty, txType)
      const mergedMemo = empDept
        ? memo.trim()
          ? `[${empDept}] ${memo.trim()}`
          : `[${empDept}]`
        : memo.trim()

      onRequestConfirmTx({
        txType,
        txDate: normalizedDate,
        empNo: trimmedEmpNo,
        empName: trimmedEmpName,
        recipients: [
          {
            empNo: trimmedEmpNo,
            empName: trimmedEmpName,
            department: empDept,
            sizeLabel: currentStockCell.sizeLabel,
          },
        ],
        item: selectedItem,
        stockCell: currentStockCell,
        qty,
        reason,
        statusNote: statusNote.trim() || '처리완료',
        memo: mergedMemo,
        nextQuantities,
      })
      return
    }

    // 지급 다중 선택 / 공장·부서 일괄 지급 (사원별 사이즈 지원 + 사이즈별 재고 합산 검증)
    if (effectiveRecipients.length === 0) {
      onNotice({
        ok: false,
        msg:
          issueTargetMode === 'MULTI'
            ? '다중 지급할 사원을 1명 이상 체크해 주세요.'
            : '일괄 지급할 공장 또는 부서를 선택해 주세요.',
      onNotice({ ok: false, msg: '수량은 1 이상이어야 합니다.' })
      return
    }

    if (txType === 'ISSUE' && currentStockCell.availableQty < qty) {
      onNotice({
        ok: false,
        msg: `가용 재고가 부족합니다. (${selectedItem.itemName} ${selectedSize} 현재 ${currentStockCell.availableQty}${selectedItem.unit})`,
      })
      return
    }

    for (const [szLabel, neededQty] of requiredQtyBySize.entries()) {
      const stockForSize = selectedItem.stocks.find((s) => s.sizeLabel === szLabel)
      const avail = stockForSize?.availableQty ?? 0
      if (avail < neededQty) {
        onNotice({
          ok: false,
          msg: `'${szLabel}' 사이즈 가용 재고가 부족합니다. (필요 ${neededQty}${selectedItem.unit} / 현재고 ${avail}${selectedItem.unit})`,
        })
        return
      }
    }

    const normalizedDate = getKstDateString(txDate)
    const nextQuantities = computeNextStockQty(currentStockCell, totalRequiredQty, 'ISSUE')
    const groupTag =
      issueTargetMode === 'GROUP'
        ? `[${batchWorkplace === 'ALL' ? '전체공장' : batchWorkplace}${
            batchDepartment === 'ALL' ? '' : `·${batchDepartment}`
          } 일괄]`
        : `[다중지급 ${effectiveRecipients.length}명]`
    const mergedMemo = memo.trim() ? `${groupTag} ${memo.trim()}` : groupTag

    const primaryEmp = effectiveRecipients[0]

    onRequestConfirmTx({
      txType: 'ISSUE',
      txDate: normalizedDate,
      empNo: primaryEmp.empNo,
      empName:
        effectiveRecipients.length > 1
          ? `${primaryEmp.empName} 외 ${effectiveRecipients.length - 1}명`
          : primaryEmp.empName,
      recipients: effectiveRecipients,
    const normalizedDate = getKstDateString(txDate)
    const nextQuantities = computeNextStockQty(currentStockCell, qty, txType)
    onRequestConfirmTx({
      txType,
      txDate: normalizedDate,
      empNo: trimmedEmpNo,
      empName: trimmedEmpName,
      item: selectedItem,
      stockCell: currentStockCell,
      qty,
      reason,
      statusNote: statusNote.trim() || '지급완료',
      memo: mergedMemo,
      statusNote: statusNote.trim() || '처리완료',
      memo: memo.trim(),
      nextQuantities,
    })
  }

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmedName = formItemName.trim()
    if (!trimmedName) {
      onNotice({ ok: false, msg: '품목명 또는 모델명을 입력해 주세요.' })
      return
    }

    const normalizedSizes: EditableSizeRow[] = [...editableSizes]
      .filter((s) => s.sizeLabel.trim() !== '')
      .map((s, idx) => ({
        ...s,
        sizeLabel: s.sizeLabel.trim(),
        sizeOrder: Number.isFinite(Number(s.sizeOrder)) ? Number(s.sizeOrder) : idx + 1,
        availableQty: Math.max(0, Math.floor(Number(s.availableQty) || 0)),
        repairQty: Math.max(0, Math.floor(Number(s.repairQty) || 0)),
        disposedQty: Math.max(0, Math.floor(Number(s.disposedQty) || 0)),
        minQty: Math.max(0, Math.floor(Number(s.minQty) || 3)),
      }))
      .sort((a, b) => a.sizeOrder - b.sizeOrder)

    if (normalizedSizes.length === 0) {
      onNotice({ ok: false, msg: '최소 1개 이상의 사이즈를 등록해 주세요.' })
      return
    }

    const resolvedGroup: SubGroupKey =
      formCategory === 'SAFETY_SHOE'
        ? 'MODEL'
        : formSubGroup === 'MODEL'
          ? 'EXTRA'
          : formSubGroup
    const resolvedGroup: SubGroupKey = formCategory === 'SAFETY_SHOE' ? 'MODEL' : formSubGroup
    const resolvedCode = formItemCode.trim() || trimmedName.toUpperCase()
    const resolvedUnit = formCategory === 'WORKWEAR' ? '벌' : '켤레'
    const resolvedImageUrl = formImageUrl.trim() || null

    if (editingItemId) {
      const target = items.find((i) => i.id === editingItemId)
      if (!target) return

      let nextStocks: StockCell[] = normalizedSizes.map((s, i) => ({
        id: s.id ?? target.stocks.find((orig) => orig.sizeLabel === s.sizeLabel)?.id,
        sizeLabel: s.sizeLabel,
        sizeOrder: s.sizeOrder || i + 1,
        availableQty: s.availableQty,
        repairQty: s.repairQty,
        disposedQty: s.disposedQty,
        minQty: s.minQty,
      }))

      if (dbConnected && UUID_REGEX.test(target.id)) {
        try {
          const { error: updErr } = await supabase
            .from('items')
            .update({
              category: formCategory,
              sub_group: resolvedGroup,
              item_code: resolvedCode,
              item_name: trimmedName,
              unit: resolvedUnit,
              image_url: resolvedImageUrl,
            })
            .eq('id', target.id)

          if (updErr) throw updErr

          const keptLabels = new Set(
            normalizedSizes.map((s) => s.sizeLabel.trim().toLowerCase())
          )
          const removedStocks = target.stocks.filter(
            (orig) => !keptLabels.has(orig.sizeLabel.trim().toLowerCase())
          )

          for (const rem of removedStocks) {
            if (rem.id && UUID_REGEX.test(rem.id)) {
              const { error: delStockErr } = await supabase
                .from('item_stocks')
                .delete()
                .eq('id', rem.id)
              if (delStockErr) throw delStockErr
            } else {
              const { error: delByLabelErr } = await supabase
                .from('item_stocks')
                .delete()
                .eq('item_id', target.id)
                .eq('size_label', rem.sizeLabel)
              if (delByLabelErr) throw delByLabelErr
            }
          }

          const updatedList: StockCell[] = []
          for (const row of nextStocks) {
            const matchedOrig = target.stocks.find(
              (orig) => orig.sizeLabel.trim().toLowerCase() === row.sizeLabel.toLowerCase()
            )
            const targetStockId = row.id ?? matchedOrig?.id

            if (targetStockId && UUID_REGEX.test(targetStockId)) {
              const { error: stockUpdErr } = await supabase
                .from('item_stocks')
                .update({
                  size_label: row.sizeLabel,
                  size_order: row.sizeOrder,
                  available_qty: row.availableQty,
                })
                .eq('id', targetStockId)
              if (stockUpdErr) throw stockUpdErr
              updatedList.push({ ...row, id: targetStockId })
            } else {
              const { data: insertedStock, error: stockInsErr } = await supabase
                .from('item_stocks')
                .insert({
                  item_id: target.id,
                  size_label: row.sizeLabel,
                  size_order: row.sizeOrder,
                  available_qty: row.availableQty,
                  repair_qty: row.repairQty,
                  disposed_qty: row.disposedQty,
                  min_qty: row.minQty,
                })
                .select('id')
                .single()
              if (stockInsErr) throw stockInsErr
              updatedList.push({
                ...row,
                id: insertedStock?.id ? String(insertedStock.id) : row.id,
              })
            }
          }
          nextStocks = updatedList
        } catch (err: any) {
          onNotice({
            ok: false,
            msg: `품목 및 사이즈 재고 수정 DB 오류: ${err?.message ?? '확인 필요'}`,
        } catch (err: any) {
          onNotice({
            ok: false,
            msg: `품목 수정 DB 오류: ${err?.message ?? '확인 필요'}`,
          })
          return
        }
      }

      setItems((prev) =>
        prev.map((item) =>
          item.id === target.id
            ? {
                ...item,
                category: formCategory,
                subGroup: resolvedGroup,
                itemCode: resolvedCode,
                itemName: trimmedName,
                unit: resolvedUnit,
                imageUrl: resolvedImageUrl,
                stocks: nextStocks,
              }
            : item
        )
      )

      if (selectedItem?.id === target.id) {
        const hasCurrentSize = nextStocks.some((s) => s.sizeLabel === selectedSize)
        if (!hasCurrentSize) {
          setSelectedSize(nextStocks[0]?.sizeLabel ?? '')
        }
      }

      setCategoryFilter(formCategory)
      setItemFilterId('ALL')
      resetItemForm(formCategory)
      onNotice({
        ok: true,
        msg: `수정 완료: '${trimmedName}' (${resolvedCode}) 품목 정보와 사이즈별 재고(${nextStocks.length}개 사이즈)가 저장되었습니다.`,
        msg: `수정 완료: '${trimmedName}' (${resolvedCode}) 품목 정보가 저장되었습니다.`,
      })
      return
    }

    // 신규 등록 (사이즈별 초기재고 및 추가/삭제 사이즈 반영)
    const totalInitQty = normalizedSizes.reduce((sum, s) => sum + s.availableQty, 0)

    let createdId = `custom-${Date.now()}`
    let stocksWithIds: StockCell[] = normalizedSizes.map((s) => ({
      sizeLabel: s.sizeLabel,
      sizeOrder: s.sizeOrder,
      availableQty: s.availableQty,
      repairQty: s.repairQty,
      disposedQty: s.disposedQty,
      minQty: s.minQty,
    // 신규 등록 (사이즈별 초기재고 개별 적용)
    const baseSizes = formCategory === 'WORKWEAR' ? WORKWEAR_SIZES : SHOE_SIZES
    const totalInitQty = baseSizes.reduce(
      (sum, s) => sum + Math.max(0, Number(sizeQtyMap[s.label] ?? 0)),
      0
    )

    let createdId = `custom-${Date.now()}`
    let stocksWithIds: StockCell[] = baseSizes.map((s) => ({
      sizeLabel: s.label,
      sizeOrder: s.order,
      availableQty: Math.max(0, Number(sizeQtyMap[s.label] ?? 0)),
      repairQty: 0,
      disposedQty: 0,
      minQty: 3,
    }))

    if (dbConnected) {
      try {
        const { data: insertedItem, error: itemErr } = await supabase
          .from('items')
          .insert({
            category: formCategory,
            sub_group: resolvedGroup,
            item_code: resolvedCode,
            item_name: trimmedName,
            unit: resolvedUnit,
            image_url: resolvedImageUrl,
            is_active: true,
            sort_order: items.length + 1,
          })
          .select('id')
          .single()

        if (itemErr) throw itemErr

        if (insertedItem?.id) {
          createdId = String(insertedItem.id)
          const stockPayload = normalizedSizes.map((s) => ({
            item_id: createdId,
            size_label: s.sizeLabel,
            size_order: s.sizeOrder,
            available_qty: s.availableQty,
            repair_qty: s.repairQty,
            disposed_qty: s.disposedQty,
            min_qty: s.minQty,
          const stockPayload = baseSizes.map((s) => ({
            item_id: createdId,
            size_label: s.label,
            size_order: s.order,
            available_qty: Math.max(0, Number(sizeQtyMap[s.label] ?? 0)),
            repair_qty: 0,
            disposed_qty: 0,
            min_qty: 3,
          }))

          const { data: insertedStocks, error: stockErr } = await supabase
            .from('item_stocks')
            .insert(stockPayload)
            .select(
              'id, size_label, size_order, available_qty, repair_qty, disposed_qty, min_qty'
            )

          if (stockErr) throw stockErr

          if (Array.isArray(insertedStocks) && insertedStocks.length > 0) {
            stocksWithIds = insertedStocks
              .map((s: any) => ({
                id: String(s.id),
                sizeLabel: String(s.size_label),
                sizeOrder: Number(s.size_order ?? 0),
                availableQty: Number(s.available_qty ?? 0),
                repairQty: Number(s.repair_qty ?? 0),
                disposedQty: Number(s.disposed_qty ?? 0),
                minQty: Number(s.min_qty ?? 3),
              }))
              .sort((a, b) => a.sizeOrder - b.sizeOrder)
          }
        }
      } catch (err: any) {
        onNotice({
          ok: false,
          msg: `신규 품목 DB 저장 오류: ${err?.message ?? '확인 필요'}`,
        })
        return
      }
    }

    const created: ItemEntry = {
      id: createdId,
      category: formCategory,
      subGroup: resolvedGroup,
      itemCode: resolvedCode,
      itemName: trimmedName,
      unit: resolvedUnit,
      imageUrl: resolvedImageUrl,
      sortOrder: items.length + 1,
      stocks: stocksWithIds,
    }

    setItems((prev) => [...prev, created])
    setCategoryFilter(created.category)
    setItemFilterId('ALL')
    setSelectedItemId(created.id)
    setSelectedSize(created.stocks[0]?.sizeLabel ?? '')
    resetItemForm(formCategory)
    onNotice({
      ok: true,
      msg: `등록 완료: '${created.itemName}' (초기 총 ${totalInitQty}${created.unit}, ${stocksWithIds.length}개 사이즈)이(가) 추가되었습니다.`,
    })
  }

      msg: `등록 완료: '${created.itemName}' (초기 총 ${totalInitQty}${created.unit})이(가) 추가되었습니다.`,
    })
  }

  const activeSizeList = formCategory === 'WORKWEAR' ? WORKWEAR_SIZES : SHOE_SIZES

  return (
    <div className="space-y-5">
      {/* 품목 등록 · 수정 · 삭제 관리 패널 */}
      {showItemManager && (
        <div className="space-y-4 rounded-2xl border border-blue-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900">품목 관리 (등록 · 수정 · 삭제)</h2>
              {editingItemId && (
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 ring-1 ring-amber-300">
                  수정 모드 활성화됨
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                resetItemForm(formCategory)
                setShowItemManager(false)
              }}
              className="text-xs text-slate-500 hover:text-slate-900"
            >
              닫기
            </button>
          </div>

          <form
            onSubmit={handleSaveItem}
            className={`space-y-3.5 rounded-xl p-4 transition ${
              editingItemId
                ? 'border-2 border-amber-400 bg-amber-50/80 shadow-xs ring-4 ring-amber-100'
                : 'border border-slate-200 bg-slate-50/50'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-slate-900">
                {editingItemId ? (
                  <span className="text-amber-900">
                    ✎ 등록 품목 수정 — 품목 정보, 사이즈별 재고, 개별 사이즈 추가/삭제를 저장합니다.
                  </span>
                ) : (
                  <span>
                    + 신규 품목 등록 — 사이즈별 초기재고와 개별 사이즈 추가/삭제, 제품 사진을
                    입력합니다.
                  </span>
                    ✎ 등록 품목 수정 — 선택한 품목의 정보와 제품 사진을 수정합니다.
                  </span>
                ) : (
                  <span>+ 신규 품목 등록 — 사이즈별 초기재고와 제품 사진을 입력합니다.</span>
                )}
              </div>
              {editingItemId && (
                <span className="rounded-md bg-amber-200/80 px-2 py-0.5 text-[11px] font-semibold text-amber-950">
                  대상 품목: {formItemName || '선택 품목'}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">분류</label>
                <select
                  value={formCategory}
                  onChange={(e) => handleCategoryFormChange(e.target.value as CategoryKey)}
                  className={inputClass}
                >
                  <option value="WORKWEAR">작업복</option>
                  <option value="SAFETY_SHOE">안전화</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">구분</label>
                {formCategory === 'SAFETY_SHOE' ? (
                  <select
                    value="MODEL"
                    disabled
                    className={`${inputClass} disabled:opacity-60`}
                  >
                    <option value="MODEL">안전화 (모델별)</option>
                  </select>
                ) : (
                  <select
                    value={formSubGroup === 'MODEL' ? 'EXTRA' : formSubGroup}
                    onChange={(e) => setFormSubGroup(e.target.value as SubGroupKey)}
                    className={inputClass}
                  >
                    <option value="BASIC">작업복 (기본지급)</option>
                    <option value="EXTRA">작업복 (기타품목)</option>
                  </select>
                )}
                <select
                  value={formCategory === 'SAFETY_SHOE' ? 'MODEL' : formSubGroup}
                  disabled={formCategory === 'SAFETY_SHOE'}
                  onChange={(e) => setFormSubGroup(e.target.value as SubGroupKey)}
                  className={`${inputClass} disabled:opacity-60`}
                >
                  <option value="BASIC">작업복 (기본지급)</option>
                  <option value="EXTRA">작업복 (기타품목)</option>
                  <option value="MODEL">안전화 (모델별)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  품번 / 모델코드
                </label>
                <input
                  type="text"
                  placeholder="예: TB-200, LS-800"
                  value={formItemCode}
                  onChange={(e) => setFormItemCode(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  품목명 / 모델명 *
                </label>
                <input
                  type="text"
                  placeholder="예: 자켓, 동잠바, 조끼"
                  value={formItemName}
                  onChange={(e) => setFormItemName(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div className="flex items-end gap-1.5">
                <button
                  type="submit"
                  className={`inline-flex flex-1 items-center justify-center gap-1 rounded-lg px-3 py-2 text-xs font-bold text-white shadow-xs ${
                    editingItemId
                      ? 'bg-amber-600 hover:bg-amber-700'
                      : 'bg-blue-600 hover:bg-blue-700'
                  }`}
                >
                  {editingItemId ? (
                    <>
                      <Pencil className="h-3.5 w-3.5" />
                      수정 저장
                    </>
                  ) : (
                    <>
                      <Plus className="h-3.5 w-3.5" />
                      품목 등록
                    </>
                  )}
                </button>
                {editingItemId && (
                  <button
                    type="button"
                    onClick={() => resetItemForm(formCategory)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    취소
                  </button>
                )}
              </div>
            </div>

            {/* 제품 사진(image_url) 입력 / 파일 선택 및 썸네일 미리보기 */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3">
              <div className="min-w-[240px] flex-1 space-y-1.5">
                <label className="block text-xs font-semibold text-slate-800">
                  제품 사진 (image_url 또는 사진 파일 선택)
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    placeholder="https://... 또는 파일 선택"
                    value={formImageUrl}
                    onChange={(e) => setFormImageUrl(e.target.value)}
                    className={`${inputClass} flex-1`}
                  />
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                    <ImageIcon className="h-3.5 w-3.5 text-blue-600" />
                    사진 선택
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageFileChange}
                      className="hidden"
                    />
                  </label>
                  {formImageUrl && (
                    <button
                      type="button"
                      onClick={() => setFormImageUrl('')}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-500 hover:bg-slate-50 hover:text-slate-800"
                    >
                      사진 지우기
                    </button>
                  )}
                </div>
              </div>

              {formImageUrl && (
                <button
                  type="button"
                  onClick={() =>
                    onOpenPhotoModal({
                      title: formItemName.trim() || '제품 사진 미리보기',
                      subtitle: formItemCode.trim() || undefined,
                      imageUrl: formImageUrl,
                    })
                  }
                  title="클릭하여 크게 보기"
                  className="group relative h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-slate-300 bg-slate-50 shadow-2xs"
                >
                  <img
                    src={formImageUrl}
                    alt={formItemName || '제품 썸네일'}
                    className="h-full w-full object-cover transition group-hover:scale-105"
                  />
                </button>
              )}
            </div>

            {/* 등록/수정 공통: 개별 사이즈 추가·삭제 및 사이즈별 재고 입력 그리드 */}
            <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-800">
                  {editingItemId
                    ? `사이즈별 재고 수정 및 사이즈 추가/삭제 (${formCategory === 'WORKWEAR' ? '작업복 · 벌' : '안전화 · 켤레'})`
                    : `사이즈별 초기재고 및 사이즈 추가/삭제 (${formCategory === 'WORKWEAR' ? '작업복 · 벌' : '안전화 · 켤레'})`}
                </span>

                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    type="text"
                    placeholder="새 사이즈 (예: 3XL, 285)"
                    value={newSizeLabel}
                    onChange={(e) => setNewSizeLabel(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        handleAddCustomSize()
                      }
                    }}
                    className="w-36 rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                  />
                  <input
                    type="number"
                    placeholder="순서"
                    value={newSizeOrder}
                    onChange={(e) => setNewSizeOrder(e.target.value)}
                    className="w-16 rounded-md border border-slate-300 bg-slate-50 px-2 py-1 text-right text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomSize}
                    className="inline-flex items-center gap-1 rounded-md border border-blue-300 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    사이즈 추가
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
                {editableSizes.map((sz, idx) => (
                  <div
                    key={`${sz.id ?? 'new'}-${sz.sizeLabel}-${idx}`}
                    className="relative rounded-lg border border-slate-200 bg-slate-50/70 p-2"
                  >
                    <div className="mb-1 flex items-center justify-between gap-1">
                      <label className="truncate text-[11px] font-semibold text-slate-700">
                        {sz.sizeLabel}
                      </label>
                      <button
                        type="button"
                        onClick={() => handleRemoveEditableSize(idx)}
                        title={`${sz.sizeLabel} 삭제`}
                        className="rounded p-0.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                    <input
                      type="number"
                      min={0}
                      value={sz.availableQty}
                      onChange={(e) => handleEditableSizeQtyChange(idx, e.target.value)}
                      className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-right text-xs font-semibold text-slate-900 focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                ))}
              </div>
            </div>
=======
            {/* 신규 등록 시 사이즈별 초기재고 개별 입력 그리드 */}
            {!editingItemId && (
              <div className="rounded-xl border border-slate-200 bg-white p-3">
                <div className="mb-2.5">
                  <span className="text-xs font-semibold text-slate-800">
                    사이즈별 초기재고 ({formCategory === 'WORKWEAR' ? '작업복 · 벌' : '안전화 · 켤레'})
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-7 lg:grid-cols-8">
                  {activeSizeList.map((sz) => (
                    <div
                      key={sz.label}
                      className="rounded-lg border border-slate-200 bg-slate-50/70 p-2"
                    >
                      <label className="mb-1 block truncate text-[11px] font-semibold text-slate-700">
                        {sz.label}
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={sizeQtyMap[sz.label] ?? 0}
                        onChange={(e) => handleSizeQtyChange(sz.label, e.target.value)}
                        className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-right text-xs font-semibold text-slate-900 focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </form>

          {/* 등록된 품목 목록 (썸네일 클릭 팝업 / 수정 / 삭제) */}
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2">사진</th>
                  <th className="px-3 py-2">분류</th>
                  <th className="px-3 py-2">구분</th>
                  <th className="px-3 py-2">코드</th>
                  <th className="px-3 py-2">품목명</th>
                  <th className="px-3 py-2 text-right">관리</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-3 py-6 text-center text-slate-400">
                      등록된 품목이 없습니다.
                    </td>
                  </tr>
                ) : (
                  items.map((item) => {
                    const isBeingEdited = editingItemId === item.id
                    return (
                      <tr
                        key={item.id}
                        className={isBeingEdited ? 'bg-amber-50/70' : 'hover:bg-slate-50'}
                      >
                        <td className="px-3 py-2">
                          {item.imageUrl ? (
                            <button
                              type="button"
                              onClick={() => openItemPhotoPopup(item)}
                              title="사진 확대 보기"
                              className="h-9 w-9 overflow-hidden rounded-md border border-slate-300 bg-slate-50 hover:ring-2 hover:ring-blue-400"
                            >
                              <img
                                src={item.imageUrl}
                                alt={item.itemName}
                                className="h-full w-full object-cover"
                              />
                            </button>
                          ) : (
                            <span className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-dashed border-slate-200 bg-slate-50 text-slate-300">
                              <ImageIcon className="h-4 w-4" />
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-slate-700">
                          {item.category === 'WORKWEAR' ? '작업복' : '안전화'}
                        </td>
                        <td className="px-3 py-2 text-slate-600">
                          {item.subGroup === 'BASIC'
                            ? '기본지급'
                            : item.subGroup === 'EXTRA'
                              ? '기타품목'
                              : '모델별'}
                        </td>
                        <td className="px-3 py-2 font-mono text-slate-600">{item.itemCode}</td>
                        <td className="px-3 py-2 font-semibold text-slate-900">
                          {item.itemName}
                          {isBeingEdited && (
                            <span className="ml-2 rounded bg-amber-200 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                              수정 중
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => startEditItem(item)}
                              className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-100"
                            >
                              <Pencil className="h-3 w-3" />
                              수정
                            </button>
                            <button
                              type="button"
                              onClick={() => onRequestDeleteItem(item)}
                              className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-100"
                            >
                              <Trash2 className="h-3 w-3" />
                              삭제
                            </button>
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
      )}

      {/* 품목 · 사이즈별 재고 현황표 (작업복 / 안전화 분리 + 헤더 우측 품목 관리 버튼) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900">품목 · 사이즈별 재고 현황표</h2>
          <div className="flex flex-wrap items-center gap-2.5">
      {/* 품목 · 사이즈별 재고 현황표 (작업복 / 안전화 분리 + 헤더 우측 품목 관리 & 0재고 제외 내려받기 버튼) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900">품목 · 사이즈별 재고 현황표</h2>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-500">
              표시 품목 {visibleItems.length}종 ·{' '}
              {hideZeroStock
                ? `0 재고 ${hiddenZeroRowCount}행 숨김 중`
                : '0 재고 포함 전체 표시 중'}
            </span>
            <button
              type="button"
              onClick={() => setShowItemManager((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-blue-700"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              품목 관리
            </button>
          </div>
        </div>

        {/* 작업복 / 안전화 필터 + 품목 선택 + 검색어 + 0 재고 보기/숨기기 토글 + 재고 0 제외 엑셀 */}
            <button
              type="button"
              onClick={handleDownloadNonZeroStockExcel}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 shadow-xs hover:bg-emerald-100"
            >
              <Download className="h-3.5 w-3.5" />
              0재고 제외 내려받기
            </button>
          </div>
        </div>

        {/* 작업복 / 안전화 필터 + 품목 선택 + 검색어 + 0 재고 보기/숨기기 토글 */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-slate-50/80 p-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['WORKWEAR', '작업복'],
                ['SAFETY_SHOE', '안전화'],
              ] as const
            ).map(([catKey, catLabel]) => (
              <button
                key={catKey}
                type="button"
                onClick={() => {
                  setCategoryFilter(catKey)
                  setItemFilterId('ALL')
                }}
                className={`rounded-lg border px-3 py-1 font-semibold transition ${
                  categoryFilter === catKey
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                {catLabel}
              </button>
            ))}

            <select
              value={itemFilterId}
              onChange={(e) => setItemFilterId(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 focus:border-blue-500 focus:outline-none"
            >
              <option value="ALL">
                {categoryFilter === 'WORKWEAR' ? '작업복' : '안전화'} 전체 (
                {categoryFilteredItems.length}종)
              </option>
              {categoryFilteredItems.map((it) => (
                <option key={it.id} value={it.id}>
                  {it.itemName} ({it.itemCode})
                </option>
              ))}
            </select>

            <div className="relative">
              <Search className="pointer-events-none absolute top-1.5 left-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="품목명·코드 검색"
                value={itemSearch}
                onChange={(e) => setItemSearch(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white py-1 pr-2.5 pl-7 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
              />
            </div>

            {(itemFilterId !== 'ALL' || itemSearch.trim() !== '') && (
              <button
                type="button"
                onClick={() => {
                  setItemFilterId('ALL')
                  setItemSearch('')
                }}
                className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
              >
                필터 초기화
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setHideZeroStock((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-semibold transition ${
                hideZeroStock
                  ? 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
                  : 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
              }`}
            >
              {hideZeroStock ? (
                <>
                  <Eye className="h-3.5 w-3.5 text-blue-600" />0 재고 보기
                </>
              ) : (
                <>
                  <EyeOff className="h-3.5 w-3.5 text-amber-700" />0 재고 숨기기
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleExportNonZeroStockExcel}
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
            >
              <Download className="h-3.5 w-3.5" />
              재고 0인 항목 제외 엑셀
            </button>
          </div>
          <button
            type="button"
            onClick={() => setHideZeroStock((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-semibold transition ${
              hideZeroStock
                ? 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
                : 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
            }`}
          >
            {hideZeroStock ? (
              <>
                <Eye className="h-3.5 w-3.5 text-blue-600" />0 재고 보기
              </>
            ) : (
              <>
                <EyeOff className="h-3.5 w-3.5 text-amber-700" />0 재고 숨기기
              </>
            )}
          </button>
        </div>

        {/* 가로 스크롤 + 왼쪽 사이즈 열 고정 */}
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[680px] border-collapse text-center text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                <th className="sticky left-0 z-10 min-w-[118px] border-r border-slate-200 bg-slate-50 px-3 py-2.5 text-left font-semibold shadow-[2px_0_4px_-2px_rgba(15,23,42,0.12)]">
                  사이즈 \ 품목
                </th>
                {visibleItems.map((item) => (
                  <th key={item.id} className="min-w-[104px] px-2.5 py-2.5 font-semibold">
                    <div className="flex items-center justify-center gap-1.5">
                      {item.imageUrl && (
                        <button
                          type="button"
                          onClick={() => openItemPhotoPopup(item)}
                          title={`${item.itemName} 사진 보기`}
                          className="h-6 w-6 shrink-0 overflow-hidden rounded border border-slate-300 bg-white hover:ring-2 hover:ring-blue-400"
                        >
                          <img
                            src={item.imageUrl}
                            alt={item.itemName}
                            className="h-full w-full object-cover"
                          />
                        </button>
                      )}
                      <span className="text-slate-900">{item.itemName}</span>
                    </div>
                    <div className="mt-0.5 text-[10px] font-normal text-slate-500">
                      {item.itemCode} · {item.unit}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {visibleItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={1 + visibleItems.length}
                    className="px-4 py-8 text-center text-slate-400"
                  >
                    표시할 품목이 없습니다. (0건)
                  </td>
                </tr>
              ) : matrixRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={1 + visibleItems.length}
                    className="px-4 py-8 text-center text-slate-400"
                  >
                    재고가 0보다 큰 사이즈가 없습니다. [0 재고 보기]를 누르면 0 재고 행을 볼 수
                    있습니다.
                  </td>
                </tr>
              ) : (
                matrixRows.map((row) => (
                  <tr key={row.sizeLabel} className="group hover:bg-slate-50/80">
                    <td className="sticky left-0 z-10 border-r border-slate-200 bg-white px-3 py-2.5 text-left font-medium text-slate-800 shadow-[2px_0_4px_-2px_rgba(15,23,42,0.08)] group-hover:bg-slate-50">
                      {row.sizeLabel}
                    </td>
                    {visibleItems.map((item) => {
                      const cell = item.stocks.find((s) => s.sizeLabel === row.sizeLabel)
                      const val = cell?.availableQty ?? 0
                      const isSelected =
                        selectedItem?.id === item.id && selectedSize === row.sizeLabel

                      let badgeClass =
                        'text-slate-800 bg-slate-50 border border-slate-200 hover:bg-slate-100'
                      if (val === 0) {
                        badgeClass =
                          'text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100'
                      } else if (val <= 3) {
                        badgeClass =
                          'text-amber-800 bg-amber-50 border border-amber-200 hover:bg-amber-100'
                      }

                      return (
                        <td key={`${item.id}-${row.sizeLabel}`} className="p-1.5">
                          <button
                            type="button"
                            onClick={() => handleCellClick(item, row.sizeLabel)}
                            className={`w-full min-w-[64px] rounded-lg px-2 py-1.5 font-semibold transition ${badgeClass} ${
                              isSelected ? 'ring-2 ring-blue-500' : ''
                            }`}
                          >
                            {val}
                          </button>
                        </td>
                      )
                    })}
                  </tr>
                ))
              )}
            </tbody>
            {visibleItems.length > 0 && (
              <tfoot>
                <tr className="border-t border-slate-300 bg-slate-100 font-bold text-slate-900">
                  <td className="sticky left-0 z-10 border-r border-slate-300 bg-slate-100 px-3 py-2.5 text-left shadow-[2px_0_4px_-2px_rgba(15,23,42,0.12)]">
                    품목 합계
                  </td>
                  {visibleItems.map((item) => {
                    const colSum = item.stocks.reduce((acc, s) => acc + s.availableQty, 0)
                    return (
                      <td key={item.id} className="px-3 py-2.5">
                        {colSum}
                      </td>
                    )
                  })}
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </section>

      {/* 하단: 지급/입고 등록(파스텔 톤 구분) + 사원별 지급 빈도 집계/사원등록 탭 */}
      {/* 하단: 지급/입고 등록(파스텔 톤 구분) + 사원별 지급 빈도 집계 및 처리 이력 */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <form
          onSubmit={handleTxFormSubmit}
          className={`space-y-3.5 rounded-2xl border p-4 shadow-xs transition lg:col-span-6 ${
            txType === 'ISSUE'
              ? 'border-sky-200 bg-sky-50/75'
              : 'border-teal-200 bg-teal-50/75'
          }`}
        >
          <div
            className={`flex items-center justify-between border-b pb-3 ${
              txType === 'ISSUE' ? 'border-sky-200/80' : 'border-teal-200/80'
            }`}
          >
            <div className="flex items-center gap-2">
              <ArrowLeftRight
                className={`h-4 w-4 ${txType === 'ISSUE' ? 'text-sky-700' : 'text-teal-700'}`}
              />
              <h2 className="text-sm font-bold text-slate-900">
                지급 · 입고 등록 ({txType === 'ISSUE' ? '지급 모드' : '입고 모드'})
              </h2>
            </div>
            <span
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold ring-1 ${
                txType === 'ISSUE'
                  ? 'bg-sky-100/90 text-sky-800 ring-sky-300'
                  : 'bg-teal-100/90 text-teal-800 ring-teal-300'
              }`}
            >
              현재고: {currentStockCell?.availableQty ?? 0}
              {selectedItem?.unit ?? ''}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-200/90 bg-white/80 p-1 text-xs">
            <button
              type="button"
              onClick={() => handleTxTypeChange('ISSUE')}
              className={`rounded-lg py-2 font-semibold transition ${
                txType === 'ISSUE'
                  ? 'bg-sky-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:bg-sky-50 hover:text-slate-900'
              }`}
            >
              지급
            </button>
            <button
              type="button"
              onClick={() => handleTxTypeChange('INBOUND')}
              className={`rounded-lg py-2 font-semibold transition ${
                txType === 'INBOUND'
                  ? 'bg-teal-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:bg-teal-50 hover:text-slate-900'
              }`}
            >
              입고
            </button>
          </div>

          {/* 지급 시 단일 선택 / 다중 선택 / 공장·부서 일괄 전환 */}
          {txType === 'ISSUE' && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-200/80 bg-white/75 px-3 py-2 text-xs">
              <span className="font-semibold text-slate-700">지급 대상 방식</span>
              <div className="inline-flex rounded-lg bg-slate-100 p-0.5">
                {(
                  [
                    ['SINGLE', '단일 선택'],
                    ['MULTI', '다중 선택'],
                    ['GROUP', '공장·부서 일괄'],
                  ] as const
                ).map(([modeKey, modeLabel]) => (
                  <button
                    key={modeKey}
                    type="button"
                    onClick={() => setIssueTargetMode(modeKey)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                      issueTargetMode === modeKey
                        ? 'bg-sky-600 text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {modeLabel}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 처리 일자 + 사원 선택(단일 / 다중 / 공장·부서 일괄) */}
          <div className="space-y-2.5 rounded-xl border border-slate-200/90 bg-white/85 p-3">
            {txType === 'ISSUE' && issueTargetMode === 'GROUP' ? (
              <div className="space-y-2.5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      처리 일자 (KST)
                    </label>
                    <input
                      type="date"
                      value={txDate}
                      onChange={(e) => setTxDate(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      공장(사업장)
                    </label>
                    <select
                      value={batchWorkplace}
                      onChange={(e) => {
                        setBatchWorkplace(e.target.value)
                        setBatchDepartment('ALL')
                      }}
                      className={inputClass}
                    >
                      <option value="ALL">전체 공장</option>
                      {batchWorkplaceOptions.map((wp) => (
                        <option key={wp} value={wp}>
                          {wp}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      부서
                    </label>
                    <select
                      value={batchDepartment}
                      onChange={(e) => setBatchDepartment(e.target.value)}
                      className={inputClass}
                    >
                      <option value="ALL">전체 부서</option>
                      {batchDepartmentOptions.map((dept) => (
                        <option key={dept} value={dept}>
                          {dept}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="max-h-[240px] overflow-y-auto rounded-lg border border-slate-200 bg-slate-50/70">
                  {groupMatchedEmployees.length === 0 ? (
                    <div className="flex h-28 items-center justify-center px-3 text-[11px] text-slate-400">
                      공장 또는 부서를 선택하면 해당 재직 사원 목록이 표시됩니다.
                    </div>
                  ) : (
                    <ul className="divide-y divide-slate-200/80 text-xs">
                      {groupMatchedEmployees.map((emp) => {
                        const cleanNo = emp.empNo.trim()
                        const assignedSize = resolveRecipientSize(cleanNo)
                        const hasHist = Boolean(latestIssuedSizeByEmpNo.get(cleanNo)?.fromHistory)
                        return (
                          <li
                            key={emp.id ?? emp.empNo}
                            className="flex h-9 items-center justify-between gap-2 px-3"
                          >
                            <div className="flex min-w-0 items-center gap-1.5">
                              <Building2 className="h-3.5 w-3.5 shrink-0 text-sky-600" />
                              <span className="shrink-0 rounded bg-slate-200/80 px-1.5 py-0.5 font-mono text-[11px] text-slate-800">
                                {cleanNo}
                              </span>
                              <span className="shrink-0 font-semibold text-slate-900">
                                {emp.empName}
                              </span>
                              <span className="truncate text-[11px] text-slate-500">
                                {emp.department || emp.workplace}
                              </span>
                              {hasHist && !recipientSizeOverrides[cleanNo] && (
                                <span
                                  title="직전 지급 이력 기반 자동 세팅"
                                  className="shrink-0 rounded bg-emerald-100 px-1 py-0.5 text-[10px] font-semibold text-emerald-800"
                                >
                                  직전
                                </span>
                              )}
                            </div>

                            <select
                              value={assignedSize}
                              onChange={(e) => handleSetRecipientSize(cleanNo, e.target.value)}
                              className="h-6 shrink-0 rounded border border-slate-300 bg-white px-1.5 text-[11px] font-semibold text-slate-800 focus:border-sky-500 focus:outline-none"
                            >
                              {(selectedItem?.stocks ?? []).map((s) => (
                                <option key={s.sizeLabel} value={s.sizeLabel}>
                                  {s.sizeLabel} ({s.availableQty})
                                </option>
                              ))}
                            </select>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </div>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      처리 일자 (KST)
                    </label>
                    <input
                      type="date"
                      value={txDate}
                      onChange={(e) => setTxDate(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="block text-xs font-medium text-slate-700">
                        {txType === 'INBOUND'
                          ? '관리직 사원 검색 *'
                          : issueTargetMode === 'MULTI'
                            ? '사원 검색 (다중 체크 · 직전사이즈 자동)'
                            : '사원 검색 *'}
                      </label>
                      {txType === 'ISSUE' && issueTargetMode === 'MULTI' && (
                        <button
                          type="button"
                          onClick={handleToggleSelectAllFiltered}
                          className="text-[11px] font-semibold text-sky-700 hover:underline"
                        >
                          검색결과 전체 선택/해제
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-slate-400" />
                      <input
                        type="text"
                        placeholder={
                          txType === 'INBOUND'
                            ? '관리직 사번·성명·부서 검색 (★ 상단)'
                            : '사번·성명·사업장·부서·직군 검색'
                        }
                        value={empKeyword}
                        onChange={(e) => {
                          setEmpKeyword(e.target.value)
                          if (
                            issueTargetMode === 'SINGLE' &&
                            empName &&
                            e.target.value.trim() !== empName
                          ) {
                            setEmpNo('')
                            setEmpName('')
                            setEmpDept('')
                          }
                        }}
                        className={`${inputClass} pl-8`}
                      />
                    </div>
                  </div>
                </div>

                {/* 검색 후보 목록 (항상 5칸 높이 고정) */}
                <div className="h-[162px] overflow-y-auto rounded-lg border border-slate-200 bg-slate-50/70">
                  {filteredEmployeeCandidates.length === 0 ? (
                    <div className="flex h-full items-center justify-center px-3 text-[11px] text-slate-400">
                      {txType === 'INBOUND'
                        ? '조건에 맞는 관리직 재직 사원이 없습니다.'
                        : '검색된 재직 사원이 없습니다.'}
                    </div>
                  ) : (
                    <ul className="divide-y divide-slate-200/80 text-xs">
                      {filteredEmployeeCandidates.map((emp) => {
                        const cleanNo = emp.empNo.trim()
                        const isMulti = txType === 'ISSUE' && issueTargetMode === 'MULTI'
                        const isChecked = selectedEmpNos.map((n) => n.trim()).includes(cleanNo)
                        const isPicked = !isMulti && empNo.trim() === cleanNo
                        const favActive = Boolean(emp.isFavorite)
                        const histSize = latestIssuedSizeByEmpNo.get(cleanNo)?.sizeLabel
                        return (
                          <li key={emp.id ?? emp.empNo}>
                            <div
                              onClick={() => handleSelectEmployee(emp)}
                              role="button"
                              tabIndex={0}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault()
                                  handleSelectEmployee(emp)
                                }
                              }}
                              className={`flex h-8 w-full cursor-pointer items-center justify-between px-3 text-left transition ${
                                isPicked || isChecked
                                  ? 'bg-blue-100/80 font-semibold text-blue-950'
                                  : 'hover:bg-white'
                              }`}
                            >
                              <div className="flex min-w-0 items-center gap-1.5">
                                {isMulti && (
                                  <span className="shrink-0 text-sky-700">
                                    {isChecked ? (
                                      <CheckSquare className="h-3.5 w-3.5" />
                                    ) : (
                                      <Square className="h-3.5 w-3.5 text-slate-400" />
                                    )}
                                  </span>
                                )}
                                {txType === 'INBOUND' && (
                                  <button
                                    type="button"
                                    onClick={(e) => handleToggleFavoriteEmployee(e, emp.empNo)}
                                    title={favActive ? '즐겨찾기 해제' : '즐겨찾기 지정'}
                                    className="shrink-0 rounded p-0.5 hover:bg-amber-100/70"
                                  >
                                    <Star
                                      className={`h-3.5 w-3.5 ${
                                        favActive
                                          ? 'fill-amber-400 text-amber-400'
                                          : 'text-slate-300 hover:text-amber-300'
                                      }`}
                                    />
                                  </button>
                                )}
                                <span className="shrink-0 rounded bg-slate-200/80 px-1.5 py-0.5 font-mono text-[11px] text-slate-800">
                                  {cleanNo}
                                </span>
                                <span className="shrink-0 font-semibold text-slate-900">
                                  {emp.empName}
                                </span>
                                <span className="shrink-0 text-[11px] text-slate-500">
                                  {emp.workplace}
                                </span>
                                <span className="truncate text-[11px] text-slate-600">
                                  {emp.department}
                                </span>
                              </div>

                              <div className="ml-2 flex shrink-0 items-center gap-1.5">
                                {isMulti && histSize && (
                                  <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                                    직전 {histSize}
                                  </span>
                                )}
                                {emp.jobGroup && (
                                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 ring-1 ring-slate-200">
                                    {emp.jobGroup}
                                  </span>
                                )}
                                <span className="text-[11px] font-semibold text-blue-700">
                                  {isMulti
                                    ? isChecked
                                      ? '포함'
                                      : '선택'
                                    : isPicked
                                      ? '선택됨'
                                      : '선택'}
                                </span>
                              </div>
                            </div>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </div>

                {/* 다중 선택 시 체크된 대상자별 사이즈 지정 리스트 */}
                {txType === 'ISSUE' &&
                  issueTargetMode === 'MULTI' &&
                  effectiveRecipients.length > 0 && (
                    <div className="max-h-36 overflow-y-auto rounded-lg border border-sky-200 bg-sky-50/50 p-2">
                      <div className="mb-1.5 flex items-center justify-between px-1 text-[11px] font-semibold text-slate-700">
                        <span>선택된 사원별 지급 사이즈 ({effectiveRecipients.length}명)</span>
                        <span className="text-[10px] text-slate-500">
                          직전 지급 이력 자동 반영 · 개별 변경 가능
                        </span>
                      </div>
                      <ul className="divide-y divide-sky-100 rounded-md border border-sky-100 bg-white text-xs">
                        {effectiveRecipients.map((rec) => {
                          const fromHist = Boolean(
                            latestIssuedSizeByEmpNo.get(rec.empNo)?.fromHistory
                          )
                          const hasOverride = Boolean(recipientSizeOverrides[rec.empNo])
                          return (
                            <li
                              key={rec.empNo}
                              className="flex items-center justify-between gap-2 px-2.5 py-1.5"
                            >
                              <div className="flex min-w-0 items-center gap-1.5">
                                <span className="font-mono text-[11px] text-slate-600">
                                  {rec.empNo}
                                </span>
                                <span className="font-semibold text-slate-900">
                                  {rec.empName}
                                </span>
                                {rec.department && (
                                  <span className="truncate text-[11px] text-slate-500">
                                    {rec.department}
                                  </span>
                                )}
                                {fromHist && !hasOverride && (
                                  <span className="rounded bg-emerald-100 px-1 py-0.5 text-[10px] font-semibold text-emerald-800">
                                    직전
                                  </span>
                                )}
                              </div>

                              <select
                                value={rec.sizeLabel ?? ''}
                                onChange={(e) => handleSetRecipientSize(rec.empNo, e.target.value)}
                                className="h-6 shrink-0 rounded border border-slate-300 bg-white px-1.5 text-[11px] font-semibold text-slate-800 focus:border-sky-500 focus:outline-none"
                              >
                                {(selectedItem?.stocks ?? []).map((s) => (
                                  <option key={s.sizeLabel} value={s.sizeLabel}>
                                    {s.sizeLabel} (재고 {s.availableQty})
                                  </option>
                                ))}
                              </select>
                            </li>
                          )
                        })}
                      </ul>
                    </div>
                  )}
              </>
            )}

            {/* 최종 선택된 대상 요약 */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
              {effectiveRecipients.length > 0 ? (
                <div className="flex flex-wrap items-center gap-2 text-slate-800">
                  <UserCheck className="h-4 w-4 text-blue-600" />
                  {effectiveRecipients.length === 1 ? (
                    <>
                      <span className="font-bold text-slate-900">
                        {effectiveRecipients[0].empName}
                      </span>
                      <span className="font-mono text-[11px] text-blue-800">
                        ({effectiveRecipients[0].empNo})
                      </span>
                      {effectiveRecipients[0].department && (
                        <span className="rounded bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200">
                          {effectiveRecipients[0].department}
                        </span>
                      )}
                    </>
                  ) : (
                    <>
                      <span className="font-bold text-slate-900">
                        총 {effectiveRecipients.length}명 대상
                      </span>
                      <span className="rounded bg-sky-100 px-2 py-0.5 text-[11px] font-semibold text-sky-900">
                        총 필요 {totalRequiredQty}
                        {selectedItem?.unit ?? '개'}
                      </span>
                      <span className="text-[11px] text-slate-600">
                        (
                        {Array.from(requiredQtyBySize.entries())
                          .map(([sz, n]) => `${sz}: ${n}`)
                          .join(', ')}
                        )
                      </span>
                    </>
                  )}
                </div>
              ) : (
                <span className="text-[11px] text-slate-500">
                  {txType === 'INBOUND'
                    ? '목록에서 관리직 사원을 선택하면 이름 · 사번 · 부서가 확정됩니다.'
                    : issueTargetMode === 'MULTI'
                      ? '지급할 사원을 1명 이상 체크해 주세요.'
                      : issueTargetMode === 'GROUP'
                        ? '일괄 지급할 공장 또는 부서를 선택해 주세요.'
                        : '목록에서 사원을 선택하면 이름 · 사번 · 부서가 확정됩니다.'}
                </span>
              )}
              {(empNo || empKeyword || selectedEmpNos.length > 0) && (
                <button
                  type="button"
                  onClick={handleClearSelectedEmployee}
                  className="text-[11px] font-medium text-slate-500 hover:text-slate-800"
                >
                  선택 초기화
                </button>
              )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                처리 일자 (KST)
              </label>
              <input
                type="date"
                value={txDate}
                onChange={(e) => setTxDate(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">사원번호 *</label>
              <input
                type="text"
                required
                placeholder="예: EMP-105"
                value={empNo}
                onChange={(e) => setEmpNo(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">사원명 *</label>
              <input
                type="text"
                required
                placeholder="예: 홍길동"
                value={empName}
                onChange={(e) => setEmpName(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                품목 / 모델명
              </label>
              <div className="flex items-center gap-1.5">
                <select
                  value={selectedItem?.id ?? ''}
                  onChange={(e) => {
                    const nextItem = items.find((i) => i.id === e.target.value)
                    if (nextItem) {
                      setSelectedItemId(nextItem.id)
                      setSelectedSize(nextItem.stocks[0]?.sizeLabel ?? '')
                      setRecipientSizeOverrides({})
                    }
                  }}
                  className={`${inputClass} flex-1`}
                >
                  {items.length === 0 ? (
                    <option value="">등록된 품목 없음</option>
                  ) : (
                    items.map((item) => (
                      <option key={item.id} value={item.id}>
                        [{item.category === 'WORKWEAR' ? '작업복' : '안전화'}] {item.itemName}
                      </option>
                    ))
                  )}
                </select>
                {selectedItem?.imageUrl && (
                  <button
                    type="button"
                    onClick={() => openItemPhotoPopup(selectedItem)}
                    title="선택 품목 사진 보기"
                    className="h-8 w-8 shrink-0 overflow-hidden rounded-lg border border-slate-300 bg-white hover:ring-2 hover:ring-blue-400"
                  >
                    <img
                      src={selectedItem.imageUrl}
                      alt={selectedItem.itemName}
                      className="h-full w-full object-cover"
                    />
                  </button>
                )}
              </div>
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between gap-1">
                <label className="block text-xs font-medium text-slate-700">기준 사이즈</label>
                {txType === 'ISSUE' &&
                  issueTargetMode !== 'SINGLE' &&
                  effectiveRecipients.length > 0 && (
                    <button
                      type="button"
                      onClick={handleApplyCurrentSizeToAllRecipients}
                      title="현재 기준 사이즈를 모든 대상자에게 일괄 적용"
                      className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-sky-700 hover:underline"
                    >
                      <Sparkles className="h-2.5 w-2.5" />
                      전체 일괄적용
                    </button>
                  )}
              </div>
              <label className="mb-1 block text-xs font-medium text-slate-700">사이즈</label>
              <select
                value={selectedSize}
                onChange={(e) => setSelectedSize(e.target.value)}
                className={inputClass}
              >
                {!selectedItem || selectedItem.stocks.length === 0 ? (
                  <option value="">사이즈 없음</option>
                ) : (
                  selectedItem.stocks.map((s) => (
                    <option key={s.sizeLabel} value={s.sizeLabel}>
                      {s.sizeLabel} (재고 {s.availableQty})
                    </option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                {txType === 'ISSUE' && issueTargetMode !== 'SINGLE'
                  ? `1인당 수량 (합계 ${totalRequiredQty})`
                  : '수량'}
              </label>
              <label className="mb-1 block text-xs font-medium text-slate-700">수량</label>
              <input
                type="number"
                min={1}
                value={qty}
                onChange={(e) => setQty(Number(e.target.value))}
                className={inputClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">사유</label>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className={inputClass}
              >
                {TX_REASONS[txType].map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">비고 / 상태</label>
              <input
                type="text"
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">메모 (선택)</label>
              <input
                type="text"
                placeholder="메모 입력"
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <button
            type="submit"
            className={`w-full rounded-xl py-2.5 text-xs font-bold text-white shadow-xs transition ${
              txType === 'ISSUE'
                ? 'bg-sky-600 hover:bg-sky-700'
                : 'bg-teal-600 hover:bg-teal-700'
            }`}
          >
            ✓ 등록 및 재고 반영
            {txType === 'ISSUE' && issueTargetMode !== 'SINGLE'
              ? ` (${effectiveRecipients.length}명 · 총 ${totalRequiredQty}${selectedItem?.unit ?? '개'})`
              : ''}
          </button>
        </form>

        {/* 사원별 지급 빈도 집계 / 사원등록 탭 */}
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <div className="flex items-center gap-1.5 rounded-xl bg-slate-100 p-1 text-xs">
              <button
                type="button"
                onClick={() => setEmployeeTab('STATS')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition ${
                  employeeTab === 'STATS'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Users className="h-3.5 w-3.5 text-emerald-600" />
                사원별 지급 빈도 집계
              </button>
              <button
                type="button"
                onClick={() => setEmployeeTab('REGISTER')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition ${
                  employeeTab === 'REGISTER'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                사원등록
                <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold text-blue-800">
                  DB 연동
                </span>
              </button>
            </div>

            {employeeTab === 'STATS' && (
              <input
                type="text"
                placeholder="사원명 또는 사원번호 검색"
                value={empSearch}
                onChange={(e) => setEmpSearch(e.target.value)}
                className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            )}
          </div>

          {employeeTab === 'REGISTER' ? (
            <EmployeeRegisterTab
              dbConnected={dbConnected}
              employees={registeredEmployees}
              onEmployeesChange={setRegisteredEmployees}
              onNotice={onNotice}
            />
          ) : (
            <>
              <div className="max-h-52 overflow-y-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-3 py-2">사원번호</th>
                      <th className="px-3 py-2">사원명</th>
                      <th className="px-3 py-2 text-right">지급 횟수</th>
                      <th className="px-3 py-2 text-right">총 수량</th>
                      <th className="px-3 py-2 text-right">최근일(KST)</th>
                      <th className="px-3 py-2 text-right">상세</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {employeeStats.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-3 py-6 text-center text-slate-400">
                          집계된 사원 이력이 없습니다. (0건)
                        </td>
                      </tr>
                    ) : (
                      employeeStats.map((row) => {
                        const isExpanded = selectedEmpStatKey === row.key
                        return (
                          <tr
                            key={row.key}
                            onClick={() =>
                              setSelectedEmpStatKey((prev) => (prev === row.key ? null : row.key))
                            }
                            className={`cursor-pointer transition ${
                              isExpanded ? 'bg-blue-50/80' : 'hover:bg-slate-50'
                            }`}
                          >
                            <td className="px-3 py-2 font-mono text-slate-700">{row.empNo}</td>
                            <td className="px-3 py-2 font-semibold text-slate-900">
                              {row.empName}
                            </td>
                            <td className="px-3 py-2 text-right font-bold text-blue-600">
                              {row.issueCount}회
                            </td>
                            <td className="px-3 py-2 text-right font-medium text-emerald-700">
                              {row.totalQty}개
                            </td>
                            <td className="px-3 py-2 text-right text-slate-500">
                              {row.lastDate ? getKstDateString(row.lastDate) : '-'}
                            </td>
                            <td className="px-3 py-2 text-right text-slate-500">
                              <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-blue-700">
                                {isExpanded ? (
                                  <>
                                    닫기 <ChevronUp className="h-3.5 w-3.5" />
                                  </>
                                ) : (
                                  <>
                                    보기 <ChevronDown className="h-3.5 w-3.5" />
                                  </>
                                )}
                              </span>
                            </td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* 선택한 사원의 지급 상세 내역 */}
              {selectedEmployeeStat && (
                <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-3 text-xs">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div className="font-bold text-slate-900">
                      {selectedEmployeeStat.empName} ({selectedEmployeeStat.empNo}) 지급 상세 내역 ·
                      총 {selectedEmployeeStat.issueCount}회 / {selectedEmployeeStat.totalQty}개
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedEmpStatKey(null)}
                      className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
                    >
                      닫기
                    </button>
                  </div>

                  <ul className="max-h-40 space-y-1.5 overflow-y-auto">
                    {selectedEmployeeStat.details.map((detail) => (
                      <li
                        key={detail.id}
                        className="rounded-lg border border-blue-100 bg-white px-3 py-2 text-slate-800"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <div>
                            <span className="mr-2 font-mono text-[11px] text-slate-500">
                              {detail.txDate}
                            </span>
                            <span className="font-semibold text-slate-900">{detail.itemName}</span>
                            <span className="mx-1.5 text-slate-400">·</span>
                            <span>{detail.sizeLabel}</span>
                            <span className="mx-1.5 text-slate-400">·</span>
                            <span className="font-bold text-blue-700">{detail.qty}개</span>
                          </div>
                          <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                            {detail.reason}
                          </span>
                        </div>
                        {detail.memo && (
                          <div className="mt-1 text-[11px] font-medium text-amber-800">
                            메모: {detail.memo}
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* 최근 처리 이력 ('사원별 지급 빈도 집계' 탭에서만 표시) */}
              <div>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-slate-700">
                    최근 처리 이력 ({txs.length}건)
                  </h3>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleExportTransactionsExcel}
                      className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
                    >
                      <Download className="h-3 w-3" />
                      엑셀 다운로드
                    </button>
                    <button
                      type="button"
                      onClick={() => setTxManageMode((v) => !v)}
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold transition ${
                        txManageMode
                          ? 'border-rose-300 bg-rose-50 text-rose-700'
                          : 'border-slate-300 bg-slate-50 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <Settings2 className="h-3 w-3" />
                      (관리)
                    </button>
                  </div>
                </div>

                <ul className="max-h-44 space-y-1.5 overflow-y-auto text-xs">
                  {txs.length === 0 ? (
                    <li className="rounded-lg border border-dashed border-slate-200 py-4 text-center text-slate-400">
                      등록된 처리 이력이 없습니다. (0건)
                    </li>
                  ) : (
                    txs.map((t) => (
                      <li
                        key={t.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"
                      >
                        <div className="space-y-0.5 text-slate-800">
                          <div>
                            <span className="mr-2 font-mono text-[11px] text-slate-500">
                              {getKstDateString(t.txDate)}
                            </span>
                            <span className="font-semibold text-slate-900">
                              {t.empName || '-'} {t.empNo ? `(${t.empNo})` : ''}
                            </span>
                            <span className="mx-1.5 text-slate-400">/</span>
                            <span>
                              {t.itemName} · {t.sizeLabel} · {t.qty}개
                            </span>
                            <span className="ml-2 text-[11px] text-slate-500">[{t.reason}]</span>
                          </div>
                          {t.memo && (
                            <div className="text-[11px] font-medium text-amber-800">
                              메모: {t.memo}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                              t.txType === 'ISSUE'
                                ? 'bg-sky-100 text-sky-800'
                                : 'bg-teal-100 text-teal-800'
                            }`}
                          >
                            {t.txType === 'ISSUE' ? '지급' : '입고'}
                          </span>
                          {txManageMode && (
                            <button
                              type="button"
                              onClick={() => onRequestDeleteTx(t)}
                              className="inline-flex items-center gap-0.5 rounded-md border border-rose-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-50"
                            >
                              <Trash2 className="h-3 w-3" />
                              삭제
                            </button>
                          )}
                        </div>
                      </li>
                    ))
                  )}
                </ul>
              </div>
            </>
          )}
          </button>
        </form>

        {/* 사원별 지급 빈도 집계 및 최근 처리 이력 */}
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-emerald-600" />
              <h2 className="text-sm font-bold text-slate-900">사원별 지급 빈도 집계</h2>
            </div>
            <input
              type="text"
              placeholder="사원명 또는 사원번호 검색"
              value={empSearch}
              onChange={(e) => setEmpSearch(e.target.value)}
              className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="max-h-52 overflow-y-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2">사원번호</th>
                  <th className="px-3 py-2">사원명</th>
                  <th className="px-3 py-2 text-right">지급 횟수</th>
                  <th className="px-3 py-2 text-right">총 수량</th>
                  <th className="px-3 py-2 text-right">최근일(KST)</th>
                  <th className="px-3 py-2 text-right">상세</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {employeeStats.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-3 py-6 text-center text-slate-400">
                      집계된 사원 이력이 없습니다. (0건)
                    </td>
                  </tr>
                ) : (
                  employeeStats.map((row) => {
                    const isExpanded = selectedEmpStatKey === row.key
                    return (
                      <tr
                        key={row.key}
                        onClick={() =>
                          setSelectedEmpStatKey((prev) => (prev === row.key ? null : row.key))
                        }
                        className={`cursor-pointer transition ${
                          isExpanded ? 'bg-blue-50/80' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="px-3 py-2 font-mono text-slate-700">{row.empNo}</td>
                        <td className="px-3 py-2 font-semibold text-slate-900">{row.empName}</td>
                        <td className="px-3 py-2 text-right font-bold text-blue-600">
                          {row.issueCount}회
                        </td>
                        <td className="px-3 py-2 text-right font-medium text-emerald-700">
                          {row.totalQty}개
                        </td>
                        <td className="px-3 py-2 text-right text-slate-500">
                          {row.lastDate ? getKstDateString(row.lastDate) : '-'}
                        </td>
                        <td className="px-3 py-2 text-right text-slate-500">
                          <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-blue-700">
                            {isExpanded ? (
                              <>
                                닫기 <ChevronUp className="h-3.5 w-3.5" />
                              </>
                            ) : (
                              <>
                                보기 <ChevronDown className="h-3.5 w-3.5" />
                              </>
                            )}
                          </span>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* 선택한 사원의 지급 상세 내역 */}
          {selectedEmployeeStat && (
            <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-3 text-xs">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="font-bold text-slate-900">
                  {selectedEmployeeStat.empName} ({selectedEmployeeStat.empNo}) 지급 상세 내역 · 총{' '}
                  {selectedEmployeeStat.issueCount}회 / {selectedEmployeeStat.totalQty}개
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedEmpStatKey(null)}
                  className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
                >
                  닫기
                </button>
              </div>

              <ul className="max-h-40 space-y-1.5 overflow-y-auto">
                {selectedEmployeeStat.details.map((detail) => (
                  <li
                    key={detail.id}
                    className="rounded-lg border border-blue-100 bg-white px-3 py-2 text-slate-800"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <div>
                        <span className="mr-2 font-mono text-[11px] text-slate-500">
                          {detail.txDate}
                        </span>
                        <span className="font-semibold text-slate-900">{detail.itemName}</span>
                        <span className="mx-1.5 text-slate-400">·</span>
                        <span>{detail.sizeLabel}</span>
                        <span className="mx-1.5 text-slate-400">·</span>
                        <span className="font-bold text-blue-700">{detail.qty}개</span>
                      </div>
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                        {detail.reason}
                      </span>
                    </div>
                    {detail.memo && (
                      <div className="mt-1 text-[11px] font-medium text-amber-800">
                        메모: {detail.memo}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-slate-700">
                최근 처리 이력 ({txs.length}건)
              </h3>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleDownloadRecentTxExcel}
                  className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
                >
                  <Download className="h-3 w-3" />
                  엑셀 내려받기
                </button>
                <button
                  type="button"
                  onClick={() => setTxManageMode((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold transition ${
                    txManageMode
                      ? 'border-rose-300 bg-rose-50 text-rose-700'
                      : 'border-slate-300 bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Settings2 className="h-3 w-3" />
                  (관리)
                </button>
              </div>
            </div>

            <ul className="max-h-44 space-y-1.5 overflow-y-auto text-xs">
              {txs.length === 0 ? (
                <li className="rounded-lg border border-dashed border-slate-200 py-4 text-center text-slate-400">
                  등록된 처리 이력이 없습니다. (0건)
                </li>
              ) : (
                txs.map((t) => (
                  <li
                    key={t.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"
                  >
                    <div className="space-y-0.5 text-slate-800">
                      <div>
                        <span className="mr-2 font-mono text-[11px] text-slate-500">
                          {getKstDateString(t.txDate)}
                        </span>
                        <span className="font-semibold text-slate-900">
                          {t.empName || '-'} {t.empNo ? `(${t.empNo})` : ''}
                        </span>
                        <span className="mx-1.5 text-slate-400">/</span>
                        <span>
                          {t.itemName} · {t.sizeLabel} · {t.qty}개
                        </span>
                        <span className="ml-2 text-[11px] text-slate-500">[{t.reason}]</span>
                      </div>
                      {t.memo && (
                        <div className="text-[11px] font-medium text-amber-800">
                          메모: {t.memo}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                          t.txType === 'ISSUE'
                            ? 'bg-sky-100 text-sky-800'
                            : 'bg-teal-100 text-teal-800'
                        }`}
                      >
                        {t.txType === 'ISSUE' ? '지급' : '입고'}
                      </span>
                      {txManageMode && (
                        <button
                          type="button"
                          onClick={() => onRequestDeleteTx(t)}
                          className="inline-flex items-center gap-0.5 rounded-md border border-rose-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3 w-3" />
                          삭제
                        </button>
                      )}
                    </div>
                  </li>
                ))
              )}
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}