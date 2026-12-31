"use client"































import { useState, useMemo, useEffect, useCallback, useRef } from "react"
import { normalizeCourseInterest } from "../utils"
import { CourseMultiSelect } from "@/components/ui/course-multi-select"
import { CreatedDateFilter } from "@/components/ui/created-date-filter"
import { TagFilter } from "@/components/tag-filter"















import {















  Phone,















  Users,















  Clock,
  ArrowUpDown,















  CheckCircle2,















  AlertCircle,















  Search,















  PhoneCall,















  Loader2,















  RefreshCw,















  X,















  Building2,















  GraduationCap,















  BookOpen,















  Edit,















  MessageSquare,
  Mail,















  Download,















  Calendar,















  ChevronLeft,















  ChevronRight,
  ChevronDown,
} from "lucide-react"















import { useToast } from "@/hooks/use-toast"















import { DashboardSkeleton } from "@/components/ui/loading-skeletons"















import { Button } from "@/components/ui/button"















import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"















import { Input } from "@/components/ui/input"















import { Badge } from "@/components/ui/badge"















import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"















import {















  Select,















  SelectContent,















  SelectItem,















  SelectTrigger,















  SelectValue,















} from "@/components/ui/select"















import {















  Popover,















  PopoverContent,















  PopoverTrigger,















} from "@/components/ui/popover"















import { Check, ChevronsUpDown } from "lucide-react"















import { ScrollArea } from "@/components/ui/scroll-area"















import {















  Table,















  TableBody,















  TableCell,















  TableHead,















  TableHeader,















  TableRow,















} from "@/components/ui/table"















import { CallOutcomeModal } from "@/components/call-outcome-modal"
import { CallPanel } from "@/components/telephony/call-panel"















import { WhatsAppDrawer } from "@/components/whatsapp-drawer"
import { EmailDrawer } from "@/components/email-drawer"















import {















  Dialog,















  DialogContent,















  DialogDescription,















  DialogFooter,















  DialogHeader,















  DialogTitle,















} from "@/components/ui/dialog"















import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"















import { Textarea } from "@/components/ui/textarea"















import { cn, formatCreatedDateTime, formatISTDateTime, parseISTDate } from "@/lib/utils"















import { useAuth } from "@/lib/auth-context"















import {















  type CallOutcome,















  mockCourses,















} from "@/lib/mock-data"















import {















  prospectsApi,















  assignmentsApi,















  callLogsApi,















  adaptApiProspectToUiProspect,















  type CallLog,















  coursesApi,















  type Course,















} from "@/lib/api-client"















import jsPDF from "jspdf"















import autoTable from "jspdf-autotable"















import * as XLSX from "xlsx"































// --- Lead Source & Lead Type option lists ---------------------















const LEAD_SOURCE_OPTIONS = [















  "Sourced Polytechnic College",















  "Engineering College",















  "Sourced ITI College",















  "Sourcing Arts and Science Colleges",















  "Wedding Photography",















  "Video Editing",















  "Solar",















]







const SHORT_TERM_COURSE_LEAD_SOURCE_OPTIONS = [



  "Chat",



  "Direct",



  "Email Campaign",



  "Facebook",



  "Give Lifes - Job Fair",



  "Job Fair 2026",



  "LinkedIn",



  "Phone",



  "VAC",



  "Web",



  "Webinar",



  "Website",



  "Website - ZForms",



  "Website Visit",



]































const LEAD_TYPE_OPTIONS = [















  "Assist",















  "VAC",















  "FDP",















  "ZOHO YCP",















  "shortTermCourse Admission",















]















const STUDENT_STATUS_LABELS: Record<string, string> = {



  warm: "Interested",



  cold_no_response: "Cold / No Response",



  cold_not_interested: "Cold / Not Interested",



  hot: "Strong Interest / Ready for Counselling",



  visit_scheduled: "Visit Planned and Confirmed",



  visit_done: "Visit Campus / Decision Awaited",



  admission_done: "Admission Successfully Completed",



}























// --- MultiSelect filter component -----------------------------















function MultiSelectFilter({















  options,















  selected,















  onChange,















  placeholder,















}: {















  options: string[]















  selected: string[]















  onChange: (vals: string[]) => void















  placeholder: string















}) {















  const [open, setOpen] = useState(false)































  const toggleOption = (val: string) => {















    if (selected.includes(val)) {















      onChange(selected.filter((item) => item !== val))















    } else {















      onChange([...selected, val])















    }















  }































  return (















    <Popover open={open} onOpenChange={setOpen}>















      <PopoverTrigger asChild>















        <Button















          variant="outline"















          role="combobox"















          aria-expanded={open}















          className="w-full sm:w-52 justify-between h-10 border text-left font-normal"















        >















          <span className="truncate text-sm">















            {selected.length > 0















              ? `${selected.length} selected`















              : <span className="text-muted-foreground">{placeholder}</span>}















          </span>















          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />















        </Button>















      </PopoverTrigger>















      <PopoverContent className="w-[260px] p-0 bg-background border shadow-md rounded-lg" align="start">















        <ScrollArea className="h-48 w-full p-1">















          {options.map((option) => {















            const isSelected = selected.includes(option)















            return (















              <div















                key={option}















                onClick={() => toggleOption(option)}















                className={cn(















                  "flex items-center gap-2 px-3 py-2 text-sm rounded-md cursor-pointer select-none transition-colors",















                  isSelected ? "bg-primary/10 text-primary font-medium" : "hover:bg-muted/50"















                )}















              >















                <div















                  className={cn(















                    "h-4 w-4 rounded border flex items-center justify-center shrink-0 transition-all",















                    isSelected ? "bg-primary border-primary text-primary-foreground" : "border-slate-300"















                  )}















                >















                  {isSelected && <Check className="h-3 w-3" />}















                </div>















                <span>{option}</span>















              </div>















            )















          })}















        </ScrollArea>















        {selected.length > 0 && (















          <div className="border-t p-2">















            <Button















              variant="ghost"















              size="sm"















              className="w-full text-xs h-7"















              onClick={() => onChange([])}















            >















              <X className="h-3 w-3 mr-1" /> Clear selection















            </Button>















          </div>















        )}















      </PopoverContent>















    </Popover>















  )















}































// --- Course search filter (single-select with search) -------------















function CourseSearchFilter({















  courses,















  selected,















  onChange,















}: {















  courses: Array<{ id: number; name: string }>















  selected: string















  onChange: (val: string) => void















}) {















  const [open, setOpen] = useState(false)















  const [query, setQuery] = useState("")































  const filtered = courses















    .filter(c => c.name.toLowerCase().includes(query.toLowerCase()))















    .slice(0, 30)































  return (















    <Popover open={open} onOpenChange={setOpen}>















      <PopoverTrigger asChild>















        <Button variant="outline" size="sm" className="w-full sm:w-auto text-sm">















          {selected && selected !== "all" ? selected : "Filter by course"}















        </Button>















      </PopoverTrigger>















      <PopoverContent className="w-[320px] p-2 bg-background border shadow-md rounded-lg" align="start">















        <div className="p-2">















          <Input placeholder="Search courses..." value={query} onChange={(e) => setQuery(e.target.value)} />















        </div>















        <ScrollArea className="h-40 p-1">















          {filtered.map(c => (















            <div key={c.id} onClick={() => { onChange(c.name); setOpen(false) }} className="px-3 py-2 text-sm cursor-pointer hover:bg-muted/50 rounded">















              {c.name}















            </div>















          ))}















          {filtered.length === 0 && <div className="px-3 py-2 text-sm text-muted-foreground">No courses</div>}















        </ScrollArea>















        <div className="border-t p-2 flex gap-2">















          <Button variant="ghost" size="sm" onClick={() => { onChange("all"); setQuery(""); setOpen(false) }}>Clear</Button>















        </div>















      </PopoverContent>















    </Popover>















  )















}































// --- Status display config -------------------------------------















const statusConfig: Record<string, { label: string; color: string }> = {















  new: { label: "New", color: "bg-[#EDF5FF] text-blue-800 border-blue-200" },















  contacted: { label: "Contacted", color: "bg-sky-100 text-sky-800 border-sky-200" },















  warm: { label: "Warm", color: "bg-warning/15 text-warning border-none" },















  hot: { label: "Strong Interest / Ready for Counselling", color: "bg-success/15 text-success border-none" },















  visit_scheduled: { label: "Visit Planned and Confirmed", color: "bg-primary/15 text-primary border-none" },















  visit_done: { label: "Visit Campus / Decision Awaited", color: "bg-warning/15 text-warning border-none" },















  admission_done: { label: "Admission Successfully Completed", color: "bg-success/25 text-success border-none" },















  cold: { label: "Cold", color: "bg-muted text-muted-foreground border-none" },















  cold_no_response: { label: "Cold / No Response", color: "bg-muted text-muted-foreground border-none" },















  cold_not_interested: { label: "Cold / Not Interested", color: "bg-destructive/15 text-destructive border-none" },















  lost: { label: "Lost", color: "bg-destructive/15 text-destructive border-none" },















  // Lead mode statuses















  "New": { label: "New", color: "bg-primary/15 text-primary border-none" },















  "Interested": { label: "Interested", color: "bg-success/15 text-success border-none" },















  "Interested Followup": { label: "Interested Followup", color: "bg-warning/15 text-warning border-none" },















  "Interested-Followup": { label: "Interested-Followup", color: "bg-warning/15 text-warning border-none" },

  "Alumni Batch": { label: "Alumni Batch", color: "bg-primary/15 text-primary border-none" },















  "Proposal To Be Sent": { label: "Proposal To Be Sent", color: "bg-primary/15 text-primary border-none" },















  "Proposal Sent": { label: "Proposal Sent", color: "bg-primary/15 text-primary border-none" },















  "Training Date Followup": { label: "Training Date Followup", color: "bg-primary/15 text-primary border-none" },















  "Qualified": { label: "Qualified", color: "bg-success/25 text-success border-none" },















  "Ringing / Not Reachable": { label: "Ringing / Not Reachable", color: "bg-warning/15 text-warning border-none" },















  "Not Interested": { label: "Not Interested", color: "bg-destructive/15 text-destructive border-none" },















}































// --- Inline Edit Cell -----------------------------------------















function InlineEditCell({















  value,















  onSave,















  placeholder = "Click to add...",















  type = "text",















  className = "",















  readOnly = false,















}: {















  value: string















  onSave: (val: string) => Promise<void>















  placeholder?: string















  type?: string















  className?: string















  readOnly?: boolean















}) {















  const [editing, setEditing] = useState(false)















  const [draft, setDraft] = useState(value)















  const [saving, setSaving] = useState(false)















  const [saved, setSaved] = useState(false)















  const inputRef = useRef<HTMLInputElement>(null)































  useEffect(() => {















    if (editing && inputRef.current) inputRef.current.focus()















  }, [editing])































  useEffect(() => { setDraft(value) }, [value])































  const commit = async () => {















    if (draft === value) { setEditing(false); return }















    setSaving(true)















    try {















      await onSave(draft.trim())















      setSaved(true)















      setTimeout(() => setSaved(false), 1800)















    } finally {















      setSaving(false)















      setEditing(false)















    }















  }































  const cancel = () => {















    setDraft(value)















    setEditing(false)















  }































  // Read-only display mode















  if (readOnly) {















    return (















      <div className={`flex items-center gap-1 px-2 py-0.5 ${className}`}>















        {value ? (















          <span















            className="text-xs text-slate-700 block overflow-hidden text-ellipsis whitespace-nowrap"















            title={value}















          >















            {value}















          </span>















        ) : (















          <span className="text-xs text-slate-300">—</span>















        )}















      </div>















    )















  }































  if (editing) {















    return (















      <div className="flex items-center gap-1">















        <input















          ref={inputRef}















          type={type}















          value={draft}















          onChange={(e) => setDraft(e.target.value)}















          onKeyDown={(e) => {















            if (e.key === "Enter") { e.preventDefault(); commit() }















            if (e.key === "Escape") { cancel() }















          }}















          className={`flex-1 min-w-[80px] border border-blue-400 rounded px-2 py-0.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-300 bg-white shadow-sm ${className}`}















          placeholder={placeholder}















          disabled={saving}















        />















        {/* Green tick — save */}















        <button















          onMouseDown={(e) => { e.preventDefault(); commit() }}















          disabled={saving}















          className="flex items-center justify-center h-6 w-6 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white shadow transition-colors shrink-0 disabled:opacity-50"















          title="Save"















        >















          {saving ? (















            <svg className="h-3 w-3 animate-spin" viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" /></svg>















          ) : (















            <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>















          )}















        </button>















        {/* Red X — cancel */}















        <button















          onMouseDown={(e) => { e.preventDefault(); cancel() }}















          className="flex items-center justify-center h-6 w-6 rounded-full bg-slate-200 hover:bg-red-100 hover:text-red-500 text-slate-400 shadow-sm transition-colors shrink-0"















          title="Cancel"















        >















          <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>















        </button>















      </div>















    )















  }































  return (















    <div















      onClick={() => setEditing(true)}















      className={`group flex items-center gap-1 cursor-pointer rounded px-2 py-0.5 hover:bg-blue-50 hover:ring-1 hover:ring-blue-200 transition-all min-w-[80px] ${className}`}















      title="Click to edit"















    >















      {saved ? (















        <span className="flex items-center gap-1 text-xs text-emerald-600 font-medium">















          <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>















          Saved















        </span>















      ) : value ? (















        <span















          className="text-xs text-slate-700 block overflow-hidden text-ellipsis whitespace-nowrap"















          title={value}















        >















          {value}















        </span>















      ) : (















        <span className="text-xs text-slate-300 italic">{placeholder}</span>















      )}















      {!saved && (















        <svg className="h-3 w-3 text-slate-300 group-hover:text-blue-400 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>















      )}















    </div>















  )















}































const normalizeDashboard = (value: unknown): "student_admission" | "college_contact" | "short_term_course" => {















  if (typeof value !== "string") return "student_admission"































  const normalized = value.trim().toLowerCase().replace(/\s+/g, "_").replace(/-/g, "_")































  if (normalized === "college_contact" || normalized === "college_contacts" || normalized === "college") {















    return "college_contact"















  }































  if (normalized === "short_term_course" || normalized === "shortTermCourse_leads" || normalized === "edii" || normalized === "edii_leads") {















    return "short_term_course"















  }







  return "student_admission"















}































const normalizeStatus = (value: string): string => {















  if (typeof value !== "string") return ""































  // Convert to lowercase















  let normalized = value.toLowerCase()































  // Remove invisible whitespace (non-breaking spaces, zero-width spaces, etc.)















  normalized = normalized.replace(/[\u00A0\u200B\u200C\u200D\u2060\uFEFF]/g, "")































  // Trim leading and trailing spaces















  normalized = normalized.trim()































  // Replace multiple spaces with a single space















  normalized = normalized.replace(/\s+/g, " ")































  // Treat underscores as spaces















  normalized = normalized.replace(/_/g, " ")































  // Remove spaces around /















  normalized = normalized.replace(/\s*\/\s*/g, "/")































  // Remove spaces around -















  normalized = normalized.replace(/\s*-\s*/g, "-")































  return normalized















}































const getProspectDashboard = (prospect: any, assignment: any) => {















  const dashboardValue = assignment?.dashboard || prospect?.dashboard || prospect?.prospect_type || prospect?.prospectType















  return normalizeDashboard(dashboardValue)















}































type ProspectQueueItem = {
  id: string | number
  lastCallAt?: string | null
  createdAt?: string | null
}

function sortProspectsByLastCall<T extends ProspectQueueItem>(
  rows: T[],
  order: "asc" | "desc",
): T[] {
  return [...rows].sort((a, b) => {
    const aLastCall = a.lastCallAt ? parseISTDate(a.lastCallAt).getTime() : Number.NaN
    const bLastCall = b.lastCallAt ? parseISTDate(b.lastCallAt).getTime() : Number.NaN
    const aHasCall = Number.isFinite(aLastCall)
    const bHasCall = Number.isFinite(bLastCall)

    if (aHasCall !== bHasCall) return aHasCall ? -1 : 1
    if (aHasCall && bHasCall && aLastCall !== bLastCall) {
      return order === "desc" ? bLastCall - aLastCall : aLastCall - bLastCall
    }

    const aCreated = a.createdAt ? new Date(a.createdAt).getTime() : 0
    const bCreated = b.createdAt ? new Date(b.createdAt).getTime() : 0
    return bCreated - aCreated
  })
}

export default function TelecallerDashboard() {















  const { user } = useAuth()















  const { toast } = useToast()















  const [searchQuery, setSearchQuery] = useState("")
  const [createdTimeSortOrder, setCreatedTimeSortOrder] = useState<"desc" | "asc">("desc")
  const [lastCallSortOrder, setLastCallSortOrder] = useState<"desc" | "asc">("desc")
  const [prospectQueueOrder, setProspectQueueOrder] = useState<string[]>([])
  const prospectQueueOrderRef = useRef(prospectQueueOrder)
  prospectQueueOrderRef.current = prospectQueueOrder

  const toggleCreatedTimeSort = () => {
    const nextOrder = createdTimeSortOrder === "desc" ? "asc" : "desc"
    setCreatedTimeSortOrder(nextOrder)
    const sorted = [...prospects].sort((a, b) => {
      const aCreated = new Date(a.createdAt).getTime()
      const bCreated = new Date(b.createdAt).getTime()
      if (aCreated !== bCreated) {
        return nextOrder === "asc" ? aCreated - bCreated : bCreated - aCreated
      }
      if (a.callbackDateTime && !b.callbackDateTime) return -1
      if (!a.callbackDateTime && b.callbackDateTime) return 1
      if (a.callbackDateTime && b.callbackDateTime) {
        return new Date(a.callbackDateTime).getTime() - new Date(b.callbackDateTime).getTime()
      }
      return 0
    })
    setProspectQueueOrder(sorted.map((prospect) => String(prospect.id)))
  }

  const toggleLastCallSort = () => {
    const nextOrder = lastCallSortOrder === "desc" ? "asc" : "desc"
    setLastCallSortOrder(nextOrder)
    setProspectQueueOrder(
      sortProspectsByLastCall(prospects, nextOrder).map((prospect) => String(prospect.id))
    )
  }
















  const [statusFilter, setStatusFilter] = useState<string>("all")















  const [courseFilter, setCourseFilter] = useState<string[]>([])















  const [leadSourceFilter, setLeadSourceFilter] = useState<string[]>([])















  const [leadTypeFilter, setLeadTypeFilter] = useState<string[]>([])
  const [tagFilter, setTagFilter] = useState<string>("")
  const [createdStartDate, setCreatedStartDate] = useState<string>("")
  const [createdEndDate, setCreatedEndDate] = useState<string>("")
  const [createdDatePreset, setCreatedDatePreset] = useState<string>("all")
  const [lastCallStartDate, setLastCallStartDate] = useState<string>("")
  const [lastCallEndDate, setLastCallEndDate] = useState<string>("")
  const [lastCallDatePreset, setLastCallDatePreset] = useState<string>("all")















  const [viewMode, setViewMode] = useState<"student_admission" | "college_contact" | "short_term_course">("student_admission")







  const [courseOptions, setCourseOptions] = useState<string[]>([])

  const resolveStatusForExport = (prospect: any, statusVal?: any) => {
    const SA_TO_STC: Record<string, string> = {
      hot: "Interested",
      warm: "Interested-Followup",
      contacted: "Interested",
      visit_scheduled: "Qualified",
      visit_done: "Qualified",
      admission_done: "Qualified",
      cold: "Not Interested",
      cold_not_interested: "Not Interested",
      cold_no_response: "Ringing / Not Reachable",
      lost: "Not Interested",
    }
    const isSTC =
      viewMode === "short_term_course" ||
      prospect?.dashboard === "short_term_course" ||
      prospect?.prospect_type === "short_term_course" ||
      prospect?.prospectType === "short_term_course" ||
      (typeof prospect?.courseInterest === "string" && (prospect.courseInterest.toLowerCase().includes("wind") || prospect.courseInterest.toLowerCase().includes("short") || prospect.courseInterest.toLowerCase().includes("wedding") || prospect.courseInterest.toLowerCase().includes("film") || prospect.courseInterest.toLowerCase().includes("solar") || prospect.courseInterest.toLowerCase().includes("logistics") || prospect.courseInterest.toLowerCase().includes("micro"))) ||
      (typeof prospect?.course_interest === "string" && (prospect.course_interest.toLowerCase().includes("wind") || prospect.course_interest.toLowerCase().includes("short") || prospect.course_interest.toLowerCase().includes("wedding")))

    const rawStatusFull: string = String(statusVal !== undefined ? statusVal : (prospect?.status || prospect?.outcome || ""))
    // Strip any " - CourseName" suffix (e.g. "Interested - Wedding Photography" → "Interested")
    const rawStatus = rawStatusFull.includes(" - ") ? rawStatusFull.split(" - ")[0].trim() : rawStatusFull
    const normKey = normalizeStatus(rawStatus)

    if (isSTC) {
      if (SA_TO_STC[rawStatus]) return SA_TO_STC[rawStatus]
      if (SA_TO_STC[normKey]) return SA_TO_STC[normKey]
      if (normKey === "hot" || normKey === "interested" || normKey.includes("strong interest")) return "Interested"
      if (normKey === "warm" || normKey.includes("followup")) return "Interested-Followup"
      if (normKey === "visit_scheduled" || normKey === "visit_done" || normKey === "admission_done" || normKey === "qualified") return "Qualified"
      if (normKey.includes("not_interested") || normKey.includes("not interested") || normKey === "cold" || normKey === "lost") return "Not Interested"
      if (normKey.includes("no_response") || normKey.includes("ringing")) return "Ringing / Not Reachable"
      return statusConfig[normKey]?.label || rawStatus || "New"
    }

    // For non-STC: strip course suffix and resolve label
    return statusConfig[normKey]?.label || statusConfig[rawStatus]?.label || rawStatus || "New"
  }















  const [leadSourceOptions, setLeadSourceOptions] = useState<string[]>(viewMode === "short_term_course" ? SHORT_TERM_COURSE_LEAD_SOURCE_OPTIONS : LEAD_SOURCE_OPTIONS)















  const [leadTypeOptionsState, setLeadTypeOptionsState] = useState<string[]>(LEAD_TYPE_OPTIONS)















  const [selectedProspect, setSelectedProspect] = useState<any | null>(null)















  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isCallPanelOpen, setIsCallPanelOpen] = useState(false)
  const [callSessionData, setCallSessionData] = useState<{ duration: number; recordingUrl?: string | null; callSid?: string } | null>(null)















  const [whatsappProspect, setWhatsappProspect] = useState<any | null>(null)















  const [isWhatsAppOpen, setIsWhatsAppOpen] = useState(false)
  const [emailProspect, setEmailProspect] = useState<any | null>(null)
  const [isEmailOpen, setIsEmailOpen] = useState(false)















  const [prospects, setProspects] = useState<any[]>([])















  const [courses, setCourses] = useState<Course[]>([])















  const [callLogs, setCallLogs] = useState<CallLog[]>([])















  const [assignments, setAssignments] = useState<any[]>([])















  const [isLoading, setIsLoading] = useState(true)
  const [isDownloading, setIsDownloading] = useState(false)
  const [isExcelColumnDialogOpen, setIsExcelColumnDialogOpen] = useState(false)
  const [selectedExcelColumns, setSelectedExcelColumns] = useState<string[]>([])
  const [excelColumnSearch, setExcelColumnSearch] = useState("")















  const [savingId, setSavingId] = useState<number | null>(null)















  const [error, setError] = useState<string | null>(null)















  const [editingCell, setEditingCell] = useState<string | null>(null)















  const [editingProspect, setEditingProspect] = useState<any | null>(null)















  const [isEditModalOpen, setIsEditModalOpen] = useState(false)















  const [singleDate, setSingleDate] = useState<string>(() => new Date().toISOString().split("T")[0])















  const [useSingleDate, setUseSingleDate] = useState<boolean>(false)
  const [countMode, setCountMode] = useState<"today" | "all">("today")















  const [statCardFilter, setStatCardFilter] = useState<string | null>(null)







  const [currentPage, setCurrentPage] = useState(1)



  const [rowsPerPage, setRowsPerPage] = useState(10)

  const prospectsRef = useRef<HTMLDivElement | null>(null)

  const handleStatCardClick = (title: string) => {
    const newFilter = statCardFilter === title ? null : title
    setStatCardFilter(newFilter)
    // after state update, scroll the prospects list into view so user sees filtered results
    setTimeout(() => {
      if (prospectsRef?.current) {
        prospectsRef.current.scrollIntoView({ behavior: "smooth", block: "start" })
      }
    }, 120)
  }































  const telecallerId = user ? Number(user.id) : 0































  // --- Fetch data -----------------------------------------------















  const fetchData = useCallback(async (options: { preserveQueueOrder?: boolean } = {}) => {















    if (!telecallerId) return















    try {















      setIsLoading(true)















      setError(null)































      const [apiProspects, apiAssignments, apiCallLogs, apiCourses] = await Promise.all([















        // Assigned-only: the dashboard filters to assignedProspectIds anyway, so
        // fetch just this telecaller's prospects instead of the whole table.
        prospectsApi.getByAssignee(telecallerId),















        assignmentsApi.getByTelecaller(telecallerId),















        callLogsApi.getByTelecaller(telecallerId),















        coursesApi.getAll(),















      ])































      setAssignments(apiAssignments)















      setCourses(apiCourses)















      setCallLogs(apiCallLogs)































      // Build dynamic course options from API courses + prospect.course_interest values















      const prospectCourseSet = new Set<string>()















      apiProspects.forEach((p: any) => {















        if (p.course_interest && p.course_interest !== "Unknown") {
          p.course_interest
            .split(",")
            .map((c: string) => c.trim())
            .filter(Boolean)
            .forEach((course: string) => prospectCourseSet.add(course))
        }















      })















      // Deduplicate course names from API (in case duplicate course names exist in DB)
      const courseNames = Array.from(
        new Set<string>(
          apiCourses
            .map((c: any) => c.name as string)
            .filter((name: string) =>
              name.trim().toLowerCase().replace(/\s+/g, "") !== "ediiwindsolar"
            )
        )
      )















      const mergedCourses = Array.from(
        new Set([...courseNames, ...Array.from(prospectCourseSet)])
      )
        .filter((course) =>
          course.trim().toLowerCase().replace(/\s+/g, "") !== "ediiwindsolar"
        )
        .sort()

      // Post-process merged course names to split concatenated entries like
      // "...July 2026Logistics..." into two separate course names.
      const concatPattern = /[a-z0-9][A-Z]/
      const normalizedSet = new Set<string>()
      mergedCourses.forEach((mc) => {
        if (concatPattern.test(mc)) {
          const norm = mc.replace(/([0-9])([A-Z])/g, "$1, $2").replace(/([a-z])([A-Z])/g, "$1, $2")
          norm.split(",").map(c => c.trim()).filter(Boolean).forEach(c => normalizedSet.add(c))
        } else {
          normalizedSet.add(mc)
        }
      })
      const finalCourses = Array.from(normalizedSet).sort()















      setCourseOptions(finalCourses)































      // Build dynamic lead source/type options from prospects















      const prospectLeadSourceSet = new Set<string>()















      const prospectLeadTypeSet = new Set<string>()















      apiProspects.forEach((p: any) => {















        const ls = p.lead_source















        if (Array.isArray(ls)) ls.forEach((v: string) => v && prospectLeadSourceSet.add(v))















        else if (typeof ls === 'string' && ls) prospectLeadSourceSet.add(ls)































        const lt = p.lead_type















        if (Array.isArray(lt)) lt.forEach((v: string) => v && prospectLeadTypeSet.add(v))















        else if (typeof lt === 'string' && lt) prospectLeadTypeSet.add(lt)















      })















      const baseLeadSourceOptions = viewMode === "short_term_course" ? SHORT_TERM_COURSE_LEAD_SOURCE_OPTIONS : LEAD_SOURCE_OPTIONS



      setLeadSourceOptions(Array.from(new Set([...baseLeadSourceOptions, ...Array.from(prospectLeadSourceSet)])).sort())















      setLeadTypeOptionsState(Array.from(new Set([...LEAD_TYPE_OPTIONS, ...Array.from(prospectLeadTypeSet)])).sort())































      // Build prospect list from today's assignments















      const assignedProspectIds = new Set(















        apiAssignments.map((a: any) => a.prospect_id)















      )































      // Enrich each prospect with last call info















      const enrichedProspects = apiProspects















        .filter((p: any) => assignedProspectIds.has(p.id))















        .map((p: any) => {















          const prospectLogs = apiCallLogs















            .filter((cl: any) => cl.prospect_id === p.id)















            .sort(















              (a: any, b: any) =>















                new Date(a.called_at).getTime() -















                new Date(b.called_at).getTime()















            )















          const lastLog = prospectLogs[prospectLogs.length - 1]















          const assignment = apiAssignments.find(















            (a: any) => a.prospect_id === p.id















          )































          // Count status changes (unique outcomes/reasons in call logs)















          let statusChangeCount = 0















          const seenOutcomes = new Set<string>()















          prospectLogs.forEach((log: any) => {















            if (log.outcome && !seenOutcomes.has(log.outcome)) {















              seenOutcomes.add(log.outcome)















              statusChangeCount++















            }















          })































          // Parse JSONB arrays from API















          const leadSource = Array.isArray(p.lead_source)















            ? p.lead_source















            : (typeof p.lead_source === "string" ? JSON.parse(p.lead_source || "[]") : [])















          const leadType = Array.isArray(p.lead_type)
            ? p.lead_type
            : (typeof p.lead_type === "string" ? JSON.parse(p.lead_type || "[]") : [])

          const proposedFor = Array.isArray(p.proposed_for)
            ? p.proposed_for
            : (typeof p.proposed_for === "string" ? JSON.parse(p.proposed_for || "[]") : [])

















          return {















            id: String(p.id),















            numericId: p.id,















            name: p.name,















            mobile: p.mobile,















            email: p.email,















            location: p.location || "",















            courseInterest: p.course_interest || "Unknown",
            courseStatuses: p.course_statuses || null,















            parentName: p.parent_name || "",















            department: p.department || "",















            status:
              lastLog?.status_after_call && (p.status === "new" || p.status === "New" || !p.status)
                ? lastLog.status_after_call
                : (p.status || lastLog?.status_after_call || "New"),
            source: p.sourced_from || "Unknown",















            createdAt: p.created_at,















            assignmentId: assignment?.id || null,















            dashboard: getProspectDashboard(p, assignment),















            lead_source: leadSource,
            lead_type: leadType,
            proposed_for: proposedFor,

            outcome: lastLog?.status_after_call || lastLog?.outcome || p.outcome || "New",
            status_after_call: lastLog?.status_after_call || p.status || p.outcome || "New",

            lead_id: p.lead_id || "",















            // New contact/profile fields















            altPhone: p.alt_phone || "",















            altPhone2: p.alt_phone_2 || "",















            altPhone3: p.alt_phone_3 || "",















            secondaryEmail: p.secondary_email || "",















            alternativeEmail: p.alternative_email || "",















            city: p.city || "",















            address: p.address || "",















            postalCode: p.postal_code || "",















            designation: p.designation || "",















            collegeName: p.college_name || p.collegeName || p.name || p.organization_name || p.institution_name || "",















            is_imported: p.is_imported || false,
            tags: p.tags || [],















            // Lead sheet data















            follow_up_date: p.follow_up_date || "",















            comments: p.comments || "",















            website: p.website || "",















            // Enriched from call logs















            lastCallAt: lastLog?.called_at || null,















            lastOutcome: lastLog?.outcome || null,
            lastStatusAfterCall: lastLog?.status_after_call || null,















            lastReason: lastLog?.reason || null,















            lastNotes: lastLog?.notes || null,















            callbackDateTime: lastLog?.callback_scheduled_at || null,















            totalCalls: statusChangeCount,















          }















        })































      // Expand short_term_course prospects with multiple courses into per-course rows.
      // No duplicate DB records are created; this is purely a display expansion.
      const expandedProspects = enrichedProspects.flatMap((p: any) => {
        const isShortTerm = p.dashboard === "short_term_course" || p.dashboard === "edii" || p.prospect_type === "short_term_course" || p.prospect_type === "edii"
        if (!isShortTerm) return [p]
        const rawCourseInterest = normalizeCourseInterest(p.courseInterest || "")
        const courses = rawCourseInterest.split(",").map((c: string) => c.trim()).filter(Boolean)
        if (courses.length <= 1) return [p]
        // Multiple courses — create one row per course with INDEPENDENT call history
        return courses.map((course: string, idx: number) => {
          // Filter call logs to only those for this specific prospect + course combination
          const courseLogs = apiCallLogs
            .filter((cl: any) => {
              if (cl.prospect_id !== p.numericId) return false
              const clCourses = normalizeCourseInterest(cl.course_interest || "").split(",").map((c: string) => c.trim()).filter(Boolean)
              return clCourses.includes(course)
            })
            .sort((a: any, b: any) => new Date(a.called_at).getTime() - new Date(b.called_at).getTime())
          const courseLastLog = courseLogs[courseLogs.length - 1] || null
          const matchedDbStatus =
            p.courseStatuses?.[course] ||
            (p.courseStatuses && Object.keys(p.courseStatuses).find((k: string) => k.trim().toLowerCase() === course.trim().toLowerCase())
              ? p.courseStatuses[Object.keys(p.courseStatuses).find((k: string) => k.trim().toLowerCase() === course.trim().toLowerCase())!]
              : null)
          const courseStatus =
            courseLastLog?.status_after_call ||
            courseLastLog?.outcome ||
            matchedDbStatus ||
            (courseLogs.length === 0 ? "New" : (p.status || "New"))
          return {
            ...p,
            // Unique synthetic ID so React keys don't collide
            id: `${p.id}_course_${idx}`,
            numericId: p.numericId, // keep original DB id for API calls
            courseInterest: course,
            status: courseStatus,
            outcome: courseStatus,
            status_after_call: courseStatus,
            // Per-course call info — override the prospect-level values
            lastCallAt: courseLastLog?.called_at || null,
            lastOutcome: courseLastLog?.outcome || null,
            lastReason: courseLastLog?.reason || null,
            lastNotes: courseLastLog?.notes || null,
            callbackDateTime: courseLastLog?.callback_scheduled_at || null,
            follow_up_date: courseLastLog?.callback_scheduled_at ? courseLastLog.callback_scheduled_at.split('T')[0] : null,
            totalCalls: courseLogs.length,
            // Visual grouping flag
            _courseRowIndex: idx,
            _courseRowTotal: courses.length,
            _isMultiCourseRow: true,
          }
        })
      })
      setProspects(expandedProspects)
      if (options.preserveQueueOrder && prospectQueueOrderRef.current.length > 0) {
        const availableIds = new Set(expandedProspects.map((prospect: any) => String(prospect.id)))
        const preservedIds = prospectQueueOrderRef.current.filter((id) => availableIds.has(id))
        const preservedIdSet = new Set(preservedIds)
        const newLeadIds = sortProspectsByLastCall(
          expandedProspects.filter((prospect: any) => !preservedIdSet.has(String(prospect.id))),
          "desc"
        ).map((prospect: any) => String(prospect.id))
        setProspectQueueOrder([...preservedIds, ...newLeadIds])
      } else {
        setLastCallSortOrder("desc")
        setProspectQueueOrder(
          sortProspectsByLastCall(expandedProspects, "desc").map((prospect: any) => String(prospect.id))
        )
      }















      if (typeof window !== "undefined") {















        window.dispatchEvent(new Event("refreshBadgeCounts"))















      }















    } catch (err) {















      setError(err instanceof Error ? err.message : "Failed to fetch data")















      toast({















        title: "Error fetching data",















        description: err instanceof Error ? err.message : "Please check your connection.",















        variant: "destructive",















      })















    } finally {















      setIsLoading(false)















    }















  }, [telecallerId, toast])







  // --- Update lead source options when viewMode changes -------------------------------



  useEffect(() => {



    const baseLeadSourceOptions = viewMode === "short_term_course" ? SHORT_TERM_COURSE_LEAD_SOURCE_OPTIONS : LEAD_SOURCE_OPTIONS



    setLeadSourceOptions(baseLeadSourceOptions)



  }, [viewMode])































  // --- Inline field save ----------------------------------------















  const handleInlineFieldSave = useCallback(async (















    prospectNumericId: number,















    field: string,















    value: string















  ) => {















    try {















      await prospectsApi.update(prospectNumericId, {
        [field]: value,
        updated_by: user?.id ? Number(user.id) : undefined,
        updated_by_name: user?.name || "Telecaller",
      })















      setProspects((prev: any[]) =>















        prev.map((p) =>















          p.numericId === prospectNumericId















            ? { ...p, [field === "alt_phone" ? "altPhone" : field === "alt_phone_2" ? "altPhone2" : field === "alt_phone_3" ? "altPhone3" : field === "secondary_email" ? "secondaryEmail" : field === "postal_code" ? "postalCode" : field]: value }















            : p















        )















      )















      toast({ title: "Saved ?", description: `${field.replace(/_/g, " ")} updated.` })















    } catch (err) {















      toast({ title: "Save failed", description: "Could not update field. Please try again.", variant: "destructive" })















    }















  }, [toast])































  useEffect(() => {















    fetchData()















  }, [fetchData])































  // --- Stats ----------------------------------------------------















  const todayLogs = useMemo(() => {















    const targetDate = useSingleDate ? singleDate : new Date().toISOString().split("T")[0]















    return callLogs.filter((cl: any) => {















      const logDate = new Date(cl.called_at).toISOString().split("T")[0]















      return logDate === targetDate















    })















  }, [callLogs, singleDate, useSingleDate])































  const todayAssignmentCount = useMemo(() => {















    const targetDate = useSingleDate ? singleDate : new Date().toISOString().split("T")[0]















    const todaysAssignmentProspectIds = new Set(















      assignments















        .filter((a: any) => a.assigned_date === targetDate)















        .map((a: any) => a.prospect_id)















    )















    return todaysAssignmentProspectIds.size















  }, [assignments, singleDate, useSingleDate])































  const telecallerStats = useMemo(() => {















    const isAllCounts = countMode === "all"
    const targetDate = useSingleDate ? singleDate : new Date().toISOString().split("T")[0]















    // Apply filters to prospects before calculating stats







    const filterProspects = (prospectList: any[]) => {







      return prospectList.filter((prospect) => {







        // Status filter







        const matchesStatus =







          statusFilter === "all" ||







          normalizeStatus(prospect.status) === normalizeStatus(statusFilter)















        // Course filter







        const isAllCourses = !courseFilter || courseFilter.length === 0 || (courseFilter.length === 1 && courseFilter[0] === "all")
        const matchesCourse =
          isAllCourses ||
          courseFilter.some((cf) => {
            if (cf === "Unknown") {
              return !prospect.courseInterest || prospect.courseInterest.trim() === "" || prospect.courseInterest === "Unknown"
            }
            return (
              prospect.courseInterest === cf ||
              normalizeCourseInterest(prospect.courseInterest || "")
                .split(",")
                .map((c: string) => c.trim())
                .filter(Boolean)
                .includes(cf)
            )
          })















        // Lead Source filter







        const matchesLeadSource =







          leadSourceFilter.length === 0 ||







          leadSourceFilter.some((ls) => (prospect.lead_source || []).includes(ls))















        // Lead Type filter







        const matchesLeadType =







          leadTypeFilter.length === 0 ||







          leadTypeFilter.some((lt) => (prospect.lead_type || []).includes(lt))















        const matchesTag =
          !tagFilter ||
          (Array.isArray(prospect.tags) && prospect.tags.includes(tagFilter))

        return matchesStatus && matchesCourse && matchesLeadSource && matchesLeadType && matchesTag







      })







    }















    const studentAdmissionProspects = filterProspects(prospects.filter((p) => p.dashboard === "student_admission"))















    const collegeContacts = filterProspects(prospects.filter((p) => p.dashboard === "college_contact"))















    const shortTermCourseProspects = filterProspects(prospects.filter((p) => p.dashboard === "short_term_course" || p.dashboard === "edii" || p.prospect_type === "short_term_course" || p.prospect_type === "edii"))































    const collegeContactIds = new Set(collegeContacts.map((p) => p.numericId))















    const studentAdmissionIds = new Set(studentAdmissionProspects.map((p) => p.numericId))















    const shortTermCourseIds = new Set(shortTermCourseProspects.map((p) => p.numericId))































    const studentAdmissionCallLogs = callLogs.filter((log) => studentAdmissionIds.has(log.prospect_id))















    const collegeContactCallLogs = callLogs.filter((log) => collegeContactIds.has(log.prospect_id))















    const shortTermCourseCallLogs = callLogs.filter((log) => shortTermCourseIds.has(log.prospect_id))































    // Student admission stats















    const latestLogByProspect = new Map<number, CallLog>()















    studentAdmissionCallLogs.forEach((log) => {















      const existing = latestLogByProspect.get(log.prospect_id)















      if (!existing || new Date(log.called_at) > new Date(existing.called_at)) {















        latestLogByProspect.set(log.prospect_id, log)















      }















    })































    // Student admission status counts (filtered by selected date)















    const studentProspectsOnDate = studentAdmissionProspects.filter((p) => {















      const assignment = assignments.find((a: any) => a.prospect_id === p.numericId)















      if (!assignment) return false















      return assignment.assigned_date === targetDate















    })































    const callbackCount = studentAdmissionCallLogs.filter((cl: any) => {







      if (!cl.callback_scheduled_at) return false







      const callDate = new Date(cl.called_at).toISOString().split("T")[0]







      return callDate === targetDate







    }).length































    const todayStudentLogs = studentAdmissionCallLogs.filter((cl: any) => {















      const logDate = new Date(cl.called_at).toISOString().split("T")[0]















      return logDate === targetDate















    })















    // Calculate calls made by course







    const callsMadeByCourse: Record<string, number> = {}







    todayStudentLogs.forEach((log: any) => {







      const prospect = studentAdmissionProspects.find((p) => p.numericId === log.prospect_id)







      if (prospect && prospect.courseInterest) {







        const course = prospect.courseInterest







        callsMadeByCourse[course] = (callsMadeByCourse[course] || 0) + 1







      }







    })















    // Calculate callbacks by course







    const callbacksByCourse: Record<string, number> = {}







    studentAdmissionCallLogs.forEach((cl: any) => {







      if (!cl.callback_scheduled_at) return







      const callDate = new Date(cl.called_at).toISOString().split("T")[0]







      if (callDate !== targetDate) return







      const prospect = studentAdmissionProspects.find((p) => p.numericId === cl.prospect_id)







      if (prospect && prospect.courseInterest) {







        const course = prospect.courseInterest







        callbacksByCourse[course] = (callbacksByCourse[course] || 0) + 1







      }







    })















    // Calculate interested by course







    const interestedByCourse: Record<string, number> = {}







    studentAdmissionCallLogs.forEach((cl: any) => {







      const callDate = new Date(cl.called_at).toISOString().split("T")[0]







      if (callDate !== targetDate) return







      const prospect = studentAdmissionProspects.find((p) => p.numericId === cl.prospect_id)







      if (prospect && prospect.courseInterest && (prospect.status === "hot" || prospect.status === "warm")) {







        const course = prospect.courseInterest







        interestedByCourse[course] = (interestedByCourse[course] || 0) + 1







      }







    })































    const todayStudentAssignmentCount = studentProspectsOnDate.length































    const studentStatusCounts = {















      warm: studentProspectsOnDate.filter((p) => p.status === "warm").length,















      cold_no_response: studentProspectsOnDate.filter((p) => p.status === "cold_no_response").length,















      cold_not_interested: studentProspectsOnDate.filter((p) => p.status === "cold_not_interested").length,















      hot: studentProspectsOnDate.filter((p) => p.status === "hot").length,















      visit_scheduled: studentProspectsOnDate.filter((p) => p.status === "visit_scheduled").length,















      visit_done: studentProspectsOnDate.filter((p) => p.status === "visit_done").length,















      admission_done: studentProspectsOnDate.filter((p) => p.status === "admission_done").length,















    }































    // College contact specific stats

    const normalizeCollegeStatus = (value: unknown) =>
      String(value ?? "")
        .trim()
        .toLowerCase()
        .replace(/[_-]+/g, " ")
        .replace(/\s+/g, " ")

    const matchesCollegeStatus = (value: unknown, ...candidates: string[]) => {
      const normalizedValue = normalizeCollegeStatus(value)
      return candidates.some((candidate) => normalizedValue === normalizeCollegeStatus(candidate))
    }

    const collegeContactsOnDate = collegeContacts.filter((p) => {
      const assignment = assignments.find((a: any) => a.prospect_id === p.numericId)
      if (!assignment) return false
      return assignment.assigned_date === targetDate
    })

    const getShortTermCourseStatusOnDate = (p: any) => {
      const logsForDate = shortTermCourseCallLogs
        .filter((cl: any) => cl.prospect_id === p.numericId)
        .filter((cl: any) => new Date(cl.called_at).toISOString().split("T")[0] === targetDate)
        .sort((a: any, b: any) => new Date(b.called_at).getTime() - new Date(a.called_at).getTime())
      const latest = logsForDate[0]
      return latest?.status_after_call ?? latest?.outcome ?? p.status_after_call ?? p.outcome ?? p.status ?? ""
    }

    const collegeContactsToday = collegeContactsOnDate.length

    // Prefer status from call logs on the target date; fall back to prospect fields
    const getStatusForProspectOnDate = (p: any) => {
      const logsForDate = collegeContactCallLogs
        .filter((cl: any) => cl.prospect_id === p.numericId)
        .filter((cl: any) => new Date(cl.called_at).toISOString().split("T")[0] === targetDate)
      if (logsForDate.length > 0) {
        // use the latest call on that date
        logsForDate.sort((a: any, b: any) => new Date(b.called_at).getTime() - new Date(a.called_at).getTime())
        const latest = logsForDate[0]
        return latest.status_after_call ?? latest.outcome ?? p.status_after_call ?? p.outcome ?? p.status ?? ""
      }
      return p.status_after_call ?? p.outcome ?? p.status ?? p.lastStatusAfterCall ?? p.lastOutcome ?? ""
    }

    const collegeInterestedIds: number[] = []
    collegeContactsOnDate.forEach((p) => {
      const statusValue = getStatusForProspectOnDate(p)
      if (matchesCollegeStatus(statusValue, "Interested", "interested", "warm", "hot")) {
        collegeInterestedIds.push(p.numericId)
      }
    })
    const collegeInterested = collegeInterestedIds.length

    const collegeCallbacks = collegeContactCallLogs.filter((cl: any) => {
      if (!cl.callback_scheduled_at) return false

      const callDate = new Date(cl.called_at).toISOString().split("T")[0]
      return callDate === targetDate
    }).length

    const collegePending = collegeContactsOnDate.filter((p) =>
      (p.outcome === "New" || p.status === "New" ||
        (p.lead_source && p.lead_source.length > 0 && (!p.outcome || p.outcome === "New"))) &&
      p.totalCalls === 0
    ).length

    const collegeCallsMade = collegeContactCallLogs.filter((cl: any) => {
      const logDate = new Date(cl.called_at).toISOString().split("T")[0]
      return logDate === targetDate
    }).length

    // Calculate college calls made by course
    const collegeCallsMadeByCourse: Record<string, number> = {}
    collegeContactCallLogs.forEach((log: any) => {
      const logDate = new Date(log.called_at).toISOString().split("T")[0]
      if (logDate === targetDate) {
        const prospect = collegeContacts.find((p) => p.numericId === log.prospect_id)
        if (prospect && prospect.courseInterest) {
          const course = prospect.courseInterest
          collegeCallsMadeByCourse[course] = (collegeCallsMadeByCourse[course] || 0) + 1
        }
      }
    })

    // Calculate college callbacks by course
    const collegeCallbacksByCourse: Record<string, number> = {}
    collegeContactCallLogs.forEach((cl: any) => {
      if (!cl.callback_scheduled_at) return
      const callDate = new Date(cl.called_at).toISOString().split("T")[0]
      if (callDate !== targetDate) return
      const prospect = collegeContacts.find((p) => p.numericId === cl.prospect_id)
      if (prospect && prospect.courseInterest) {
        const course = prospect.courseInterest
        collegeCallbacksByCourse[course] = (collegeCallbacksByCourse[course] || 0) + 1
      }
    })

    // Calculate college interested by course
    const collegeInterestedByCourse: Record<string, number> = {}
    collegeContactsOnDate.forEach((p) => {
      const statusValue = getStatusForProspectOnDate(p)
      if (matchesCollegeStatus(statusValue, "Interested", "interested", "warm", "hot")) {
        const course = p.courseInterest || "Unknown"
        collegeInterestedByCourse[course] = (collegeInterestedByCourse[course] || 0) + 1
      }
    })

    // College contact status counts (filtered by selected date)
    const collegeStatusCounts = {
      New: collegeContactsOnDate.filter((p) => {
        const statusValue = p.status_after_call ?? p.outcome ?? p.status ?? p.lastStatusAfterCall ?? p.lastOutcome ?? ""
        return matchesCollegeStatus(statusValue, "New")
      }).length,

      Interested: collegeInterestedIds.length,

      "Interested Followup": collegeContactsOnDate.filter((p) => {
        const statusValue = getStatusForProspectOnDate(p)
        return matchesCollegeStatus(statusValue, "Interested Followup", "Interested-Followup", "interested followup", "interested follow up")
      }).length,

      "Proposal To Be Sent": collegeContactsOnDate.filter((p) => {
        const statusValue = p.status_after_call ?? p.outcome ?? p.status ?? p.lastStatusAfterCall ?? p.lastOutcome ?? ""
        return matchesCollegeStatus(statusValue, "Proposal To Be Sent", "proposal to be sent")
      }).length,

      "Proposal Sent": collegeContactsOnDate.filter((p) => {
        const statusValue = p.status_after_call ?? p.outcome ?? p.status ?? p.lastStatusAfterCall ?? p.lastOutcome ?? ""
        return matchesCollegeStatus(statusValue, "Proposal Sent", "proposal sent")
      }).length,

      "Training Date Followup": collegeContactsOnDate.filter((p) => {
        const statusValue = p.status_after_call ?? p.outcome ?? p.status ?? p.lastStatusAfterCall ?? p.lastOutcome ?? ""
        return matchesCollegeStatus(statusValue, "Training Date Followup", "training date followup")
      }).length,

      Qualified: collegeContactsOnDate.filter((p) => {
        const statusValue = p.status_after_call ?? p.outcome ?? p.status ?? p.lastStatusAfterCall ?? p.lastOutcome ?? ""
        return matchesCollegeStatus(statusValue, "Qualified", "qualified")
      }).length,

      "Direct Visit": collegeContactsOnDate.filter((p) => {
        const statusValue = p.status_after_call ?? p.outcome ?? p.status ?? p.lastStatusAfterCall ?? p.lastOutcome ?? ""
        return matchesCollegeStatus(statusValue, "Direct Visit", "direct visit")
      }).length,

      "Invalid Contact": collegeContactsOnDate.filter((p) => {
        const statusValue = p.status_after_call ?? p.outcome ?? p.status ?? p.lastStatusAfterCall ?? p.lastOutcome ?? ""
        return matchesCollegeStatus(statusValue, "Invalid Contact", "invalid contact")
      }).length,

      "Ringing / Not Reachable": collegeContactsOnDate.filter((p) => {
        const statusValue = p.status_after_call ?? p.outcome ?? p.status ?? p.lastStatusAfterCall ?? p.lastOutcome ?? ""
        return matchesCollegeStatus(statusValue, "Ringing / Not Reachable", "ringing not reachable", "ringing / not reachable")
      }).length,

      "Not Interested": collegeContactsOnDate.filter((p) => {
        const statusValue = p.status_after_call ?? p.outcome ?? p.status ?? p.lastStatusAfterCall ?? p.lastOutcome ?? ""
        return matchesCollegeStatus(statusValue, "Not Interested", "not interested")
      }).length,
    }

    // shortTermCourse specific stats
    const shortTermCourseProspectsOnDate = shortTermCourseProspects.filter((p) => {
      const assignment = assignments.find((a: any) => a.prospect_id === p.numericId)
      if (!assignment) return false
      return assignment.assigned_date === targetDate
    })































    // Total shortTermCourse leads (not filtered by date)















    const shortTermCourseTotal = shortTermCourseProspects.length































    const shortTermCourseToday = shortTermCourseProspectsOnDate.length































    const shortTermCourseInterested = shortTermCourseProspectsOnDate.filter((p) =>
      normalizeStatus(getShortTermCourseStatusOnDate(p)) === "interested"
    ).length



































    const shortTermCourseCallbacks = shortTermCourseCallLogs.filter((cl: any) => {







      if (!cl.callback_scheduled_at) return false







      const callDate = new Date(cl.called_at).toISOString().split("T")[0]







      return callDate === targetDate







    }).length































    const shortTermCoursePending = shortTermCourseProspectsOnDate.filter((p) =>















      (p.outcome === "New" || p.status === "New" ||















        (p.lead_source && p.lead_source.length > 0 && (!p.outcome || p.outcome === "New"))) &&















      p.totalCalls === 0















    ).length































    // Count unique prospect+course combinations called today (last call only)
    const todayShortTermLogsMap = new Map<string, any>()
    shortTermCourseCallLogs.forEach((cl: any) => {
      const logDate = new Date(cl.called_at).toLocaleDateString("en-CA")
      if (logDate !== targetDate) return
      const course = (cl.course_interest || "").trim() ||
        shortTermCourseProspects.find((p) => p.numericId === cl.prospect_id)?.courseInterest || ""
      const key = `${cl.prospect_id}||${course}`
      const existing = todayShortTermLogsMap.get(key)
      if (!existing || new Date(cl.called_at) > new Date(existing.called_at)) {
        todayShortTermLogsMap.set(key, { ...cl, _resolvedCourse: course })
      }
    })
    const shortTermCourseCallsMade = todayShortTermLogsMap.size

    // Calculate shortTermCourse calls made by course (deduplicated)
    const shortTermCourseCallsMadeByCourse: Record<string, number> = {}
    todayShortTermLogsMap.forEach((log) => {
      const course = log._resolvedCourse
      if (course) {
        shortTermCourseCallsMadeByCourse[course] = (shortTermCourseCallsMadeByCourse[course] || 0) + 1
      }
    })















    // Calculate shortTermCourse callbacks by course







    const shortTermCourseCallbacksByCourse: Record<string, number> = {}







    shortTermCourseCallLogs.forEach((cl: any) => {







      if (!cl.callback_scheduled_at) return







      const callDate = new Date(cl.called_at).toLocaleDateString("en-CA")







      if (callDate !== targetDate) return







      // Use course_interest from the call log directly
      const course = (cl.course_interest || "").trim() ||
        shortTermCourseProspects.find((p) => p.numericId === cl.prospect_id)?.courseInterest || ""







      if (course) {







        shortTermCourseCallbacksByCourse[course] = (shortTermCourseCallbacksByCourse[course] || 0) + 1







      }







    })















    // Calculate shortTermCourse interested by course




    const shortTermCourseInterestedByCourse: Record<string, number> = {}
    shortTermCourseProspectsOnDate.forEach((p) => {
      if (normalizeStatus(getShortTermCourseStatusOnDate(p)) === "interested") {
        const course = p.courseInterest || "Unknown"
        shortTermCourseInterestedByCourse[course] = (shortTermCourseInterestedByCourse[course] || 0) + 1
      }
    })































    // shortTermCourse status counts (filtered by selected date)















    const shortTermCourseStatusCounts = {















      New: shortTermCourseProspects.filter((p) => p.outcome === "New" || p.status === "New" || (!p.outcome && !p.status)).length,















      Interested: shortTermCourseProspects.filter((p) =>
        normalizeStatus(p.outcome ?? p.status ?? "") === "interested"
      ).length,































      "Interested-Followup": shortTermCourseProspects.filter((p) => p.outcome === "Interested-Followup" || p.status === "Interested-Followup").length,

      "Alumni Batch": shortTermCourseProspects.filter((p) => p.outcome === "Alumni Batch" || p.status === "Alumni Batch").length,















      Qualified: shortTermCourseProspects.filter((p) => p.outcome === "Qualified" || p.status === "Qualified").length,















      "Ringing / Not Reachable": shortTermCourseProspects.filter((p) => p.outcome === "Ringing / Not Reachable" || p.status === "Ringing / Not Reachable").length,















      "Not Interested": shortTermCourseProspects.filter((p) => p.outcome === "Not Interested" || p.status === "Not Interested").length,















    }































    return {
      // Student admission stats
      totalProspects: studentAdmissionProspects.length,
      todaysProspects: isAllCounts ? studentAdmissionProspects.length : todayStudentAssignmentCount,
      callsMade: isAllCounts ? studentAdmissionCallLogs.length : todayStudentLogs.length,
      callbacksDue: isAllCounts ? studentAdmissionCallLogs.filter((cl: any) => Boolean(cl.callback_scheduled_at)).length : callbackCount,
      admitted: isAllCounts ? studentAdmissionProspects.filter((p) => p.status === "admission_done").length : studentProspectsOnDate.filter((p) => p.status === "admission_done").length,
      pending: isAllCounts
        ? studentAdmissionProspects.filter((p) => (p.status === "new" || p.status === "New" || p.status === "warm" || !p.status || (p.status === "contacted" && p.totalCalls === 0)) && (p.totalCalls === 0 || !p.totalCalls)).length
        : studentProspectsOnDate.filter((p) => p.status === "new" || p.status === "New" || (p.status === "contacted" && p.totalCalls === 0)).length,
      visitDone: isAllCounts ? studentAdmissionProspects.filter((p) => p.status === "visit_done").length : studentProspectsOnDate.filter((p) => p.status === "visit_done").length,
      studentStatusCounts,
      callsMadeByCourse,
      callbacksByCourse,
      interestedByCourse,

      // College contact stats
      collegeContactsToday: isAllCounts ? collegeContacts.length : collegeContactsToday,
      collegeInterested: isAllCounts
        ? collegeContacts.filter((p) => matchesCollegeStatus(p.status_after_call ?? p.outcome ?? p.status ?? p.lastStatusAfterCall ?? p.lastOutcome ?? "", "Interested", "interested", "warm", "hot")).length
        : collegeInterested,
      collegeInterestedIds,
      collegeCallbacks: isAllCounts ? collegeContactCallLogs.filter((cl: any) => Boolean(cl.callback_scheduled_at)).length : collegeCallbacks,
      collegePending: isAllCounts
        ? collegeContacts.filter((p) => (p.outcome === "New" || p.status === "New" || (!p.outcome && !p.status) || (p.lead_source && p.lead_source.length > 0 && (!p.outcome || p.outcome === "New"))) && (p.totalCalls === 0 || !p.totalCalls)).length
        : collegePending,
      collegeCallsMade: isAllCounts ? collegeContactCallLogs.length : collegeCallsMade,
      collegeCallsMadeByCourse,
      collegeCallbacksByCourse,
      collegeInterestedByCourse,
      collegeStatusCounts,

      // shortTermCourse stats
      shortTermCourseToday: isAllCounts ? shortTermCourseProspects.length : shortTermCourseToday,
      shortTermCourseTotal,
      shortTermCourseInterested: isAllCounts
        ? shortTermCourseProspects.filter((p) => normalizeStatus(p.outcome ?? p.status ?? "") === "interested").length
        : shortTermCourseInterested,
      shortTermCourseCallbacks: isAllCounts ? shortTermCourseCallLogs.filter((cl: any) => Boolean(cl.callback_scheduled_at)).length : shortTermCourseCallbacks,
      shortTermCoursePending: isAllCounts
        ? shortTermCourseProspects.filter((p) => (p.outcome === "New" || p.status === "New" || (!p.outcome && !p.status) || (p.lead_source && p.lead_source.length > 0 && (!p.outcome || p.outcome === "New"))) && (p.totalCalls === 0 || !p.totalCalls)).length
        : shortTermCoursePending,
      shortTermCourseCallsMade: isAllCounts ? shortTermCourseCallLogs.length : shortTermCourseCallsMade,
      shortTermCourseCallsMadeByCourse,
      shortTermCourseCallbacksByCourse,
      shortTermCourseInterestedByCourse,
      shortTermCourseStatusCounts,
    }
  }, [prospects, todayAssignmentCount, callLogs, todayLogs, assignments, singleDate, useSingleDate, countMode, statusFilter, courseFilter, leadSourceFilter, leadTypeFilter, viewMode])































  // Student Admission stat cards















  const studentAdmissionCards = [















    {















      title: "Total Prospects",















      value: telecallerStats.totalProspects,















      icon: Users,















      color: "text-muted-foreground",















      bgColor: "bg-muted",















    },















    {















      title: useSingleDate ? `Prospects (${singleDate})` : "Today's Prospects",















      value: telecallerStats.todaysProspects,















      icon: Users,















      color: "text-primary",















      bgColor: "bg-primary/10",















    },















    {















      title: useSingleDate ? `Calls Made (${singleDate})` : "Calls Made",















      value: telecallerStats.callsMade,















      icon: PhoneCall,















      color: "text-success",















      bgColor: "bg-success/10",















    },















    {















      title: "Callbacks",















      value: telecallerStats.callbacksDue,















      icon: AlertCircle,















      color: "text-warning",















      bgColor: "bg-warning/10",















    },















    {















      title: "Admitted",















      value: telecallerStats.admitted,















      icon: CheckCircle2,















      color: "text-success",















      bgColor: "bg-success/15",















    },















    {















      title: "Pending",















      value: telecallerStats.pending,















      icon: Clock,















      color: "text-warning",















      bgColor: "bg-warning/10",















    },















    {















      title: "Visit Done / Decision Pending",















      value: telecallerStats.visitDone,















      icon: CheckCircle2,















      color: "text-primary",















      bgColor: "bg-primary/10",















    },















  ]































  // College Contact stat cards















  const collegeContactCards = [















    {















      title: useSingleDate ? `Prospects (${singleDate})` : "Today's Prospects",















      value: telecallerStats.collegeContactsToday,















      icon: Building2,















      color: "text-primary",















      bgColor: "bg-primary/10",















    },















    {















      title: useSingleDate ? `Calls Made (${singleDate})` : "Calls Made",















      value: telecallerStats.collegeCallsMade,















      icon: PhoneCall,















      color: "text-success",















      bgColor: "bg-success/10",















    },















    {















      title: "Interested",















      value: telecallerStats.collegeInterested,















      icon: CheckCircle2,















      color: "text-success",















      bgColor: "bg-success/10",















    },















    {















      title: "Callbacks",















      value: telecallerStats.collegeCallbacks,















      icon: AlertCircle,















      color: "text-warning",















      bgColor: "bg-warning/10",















    },















    {















      title: "Pending",















      value: telecallerStats.collegePending,















      icon: Clock,















      color: "text-warning",















      bgColor: "bg-warning/10",















    },















  ]































  // shortTermCourse stat cards















  const shortTermCourseCards = [















    {















      title: "Total Leads",















      value: telecallerStats.shortTermCourseTotal,















      icon: Users,















      color: "text-blue-700",















      bgColor: "bg-blue-100",















    },















    {















      title: useSingleDate ? `Prospects (${singleDate})` : "Today's Prospects",















      value: telecallerStats.shortTermCourseToday,















      icon: Building2,















      color: "text-blue-700",















      bgColor: "bg-blue-100",















    },















    {















      title: useSingleDate ? `Calls Made (${singleDate})` : "Calls Made",















      value: telecallerStats.shortTermCourseCallsMade,















      icon: PhoneCall,















      color: "text-green-700",















      bgColor: "bg-emerald-100",















    },















    {















      title: "Interested",















      value: telecallerStats.shortTermCourseInterested,















      icon: CheckCircle2,















      color: "text-purple-700",















      bgColor: "bg-purple-100",















    },















    {















      title: "Callbacks",















      value: telecallerStats.shortTermCourseCallbacks,















      icon: AlertCircle,















      color: "text-orange-700",















      bgColor: "bg-orange-100",















    },















    {















      title: "Pending",















      value: telecallerStats.shortTermCoursePending,















      icon: Clock,















      color: "text-warning",















      bgColor: "bg-warning/10",















    },















  ]















  const statCards = viewMode === "student_admission" ? studentAdmissionCards : viewMode === "college_contact" ? collegeContactCards : viewMode === "short_term_course" ? shortTermCourseCards : []































  // --- Download functions -------------------------------------------















  const downloadPDF = () => {















    const effectiveDate = useSingleDate ? singleDate : new Date().toISOString().split("T")[0]















    const doc = new jsPDF()































    // Title















    doc.setFontSize(18)















    doc.text("Telecaller Dashboard Report", 14, 22)















    doc.setFontSize(11)















    doc.text(`Date: ${effectiveDate}`, 14, 30)















    doc.text(`View Mode: ${viewMode.replace(/_/g, " ").toUpperCase()}`, 14, 38)































    // Stats table based on view mode















    let statsData: any[] = []















    if (viewMode === "student_admission") {















      statsData = [















        ["Metric", "Count"],















        ["Total Prospects", telecallerStats.totalProspects],















        [`Today's Prospects (${effectiveDate})`, telecallerStats.todaysProspects],















        [`Calls Made (${effectiveDate})`, telecallerStats.callsMade],















        ["Callbacks Due", telecallerStats.callbacksDue],















        ["Admitted", telecallerStats.admitted],















        ["Pending", telecallerStats.pending],















        ["Visit Done / Decision Pending", telecallerStats.visitDone],















        // Status counts















        ["", ""],















        ["Status Breakdown", ""],















        ["Interested", telecallerStats.studentStatusCounts.warm],















        ["Cold / No Response", telecallerStats.studentStatusCounts.cold_no_response],















        ["Cold / Not Interested", telecallerStats.studentStatusCounts.cold_not_interested],















        ["Strong Interest / Ready for Counselling", telecallerStats.studentStatusCounts.hot],















        ["Visit Planned and Confirmed", telecallerStats.studentStatusCounts.visit_scheduled],















        ["Visit Campus / Decision Awaited", telecallerStats.studentStatusCounts.visit_done],















        ["Admission Successfully Completed", telecallerStats.studentStatusCounts.admission_done],















      ]















    } else if (viewMode === "college_contact") {















      statsData = [















        ["Metric", "Count"],















        [`Today's Prospects (${effectiveDate})`, telecallerStats.collegeContactsToday],















        [`Calls Made (${effectiveDate})`, telecallerStats.collegeCallsMade],















        ["Interested", telecallerStats.collegeInterested],















        ["Callbacks", telecallerStats.collegeCallbacks],















        ["Pending", telecallerStats.collegePending],















        // Status counts















        ["", ""],















        ["Status Breakdown", ""],















        ["New", telecallerStats.collegeStatusCounts.New],















        ["Interested", telecallerStats.collegeStatusCounts.Interested],















        ["Interested Followup", telecallerStats.collegeStatusCounts["Interested Followup"]],















        ["Proposal To Be Sent", telecallerStats.collegeStatusCounts["Proposal To Be Sent"]],















        ["Proposal Sent", telecallerStats.collegeStatusCounts["Proposal Sent"]],















        ["Training Date Followup", telecallerStats.collegeStatusCounts["Training Date Followup"]],















        ["Qualified", telecallerStats.collegeStatusCounts.Qualified],















        ["Direct Visit", telecallerStats.collegeStatusCounts["Direct Visit"]],















        ["Invalid Contact", telecallerStats.collegeStatusCounts["Invalid Contact"]],















        ["Ringing / Not Reachable", telecallerStats.collegeStatusCounts["Ringing / Not Reachable"]],















        ["Not Interested", telecallerStats.collegeStatusCounts["Not Interested"]],















      ]















    } else if (viewMode === "short_term_course") {















      statsData = [















        ["Metric", "Count"],















        [`Today's Prospects (${effectiveDate})`, telecallerStats.shortTermCourseToday],















        [`Calls Made (${effectiveDate})`, telecallerStats.shortTermCourseCallsMade],















        ["Interested", telecallerStats.shortTermCourseInterested],















        ["Callbacks", telecallerStats.shortTermCourseCallbacks],















        ["Pending", telecallerStats.shortTermCoursePending],















        // Status counts















        ["", ""],















        ["Status Breakdown", ""],















        ["New", telecallerStats.shortTermCourseStatusCounts.New],















        ["Interested", telecallerStats.shortTermCourseStatusCounts.Interested],































        ["Interested-Followup", telecallerStats.shortTermCourseStatusCounts["Interested-Followup"]],

        ["Alumni Batch", telecallerStats.shortTermCourseStatusCounts["Alumni Batch"]],















        ["Qualified", telecallerStats.shortTermCourseStatusCounts.Qualified],















        ["Ringing / Not Reachable", telecallerStats.shortTermCourseStatusCounts["Ringing / Not Reachable"]],















        ["Not Interested", telecallerStats.shortTermCourseStatusCounts["Not Interested"]],















      ]















    }































    const statsTable = autoTable(doc, {















      startY: 48,















      head: [["Metric", "Count"]],















      body: statsData.slice(1),















      theme: "grid",















      headStyles: { fillColor: [15, 98, 254] },















    })































    doc.save(`telecaller-dashboard-${viewMode}-${effectiveDate}.pdf`)















  }































  const downloadExcel = () => {















    const effectiveDate = useSingleDate ? singleDate : new Date().toISOString().split("T")[0]































    // Stats data based on view mode















    let statsData: any[] = []















    if (viewMode === "student_admission") {















      statsData = [















        ["Metric", "Count"],















        ["Total Prospects", telecallerStats.totalProspects],















        [`Today's Prospects (${effectiveDate})`, telecallerStats.todaysProspects],















        [`Calls Made (${effectiveDate})`, telecallerStats.callsMade],















        ["Callbacks Due", telecallerStats.callbacksDue],















        ["Admitted", telecallerStats.admitted],















        ["Pending", telecallerStats.pending],















        ["Visit Done / Decision Pending", telecallerStats.visitDone],















        // Status counts















        ["", ""],















        ["Status Breakdown", ""],















        ["Interested", telecallerStats.studentStatusCounts.warm],















        ["Cold / No Response", telecallerStats.studentStatusCounts.cold_no_response],















        ["Cold / Not Interested", telecallerStats.studentStatusCounts.cold_not_interested],















        ["Strong Interest / Ready for Counselling", telecallerStats.studentStatusCounts.hot],















        ["Visit Planned and Confirmed", telecallerStats.studentStatusCounts.visit_scheduled],















        ["Visit Campus / Decision Awaited", telecallerStats.studentStatusCounts.visit_done],















        ["Admission Successfully Completed", telecallerStats.studentStatusCounts.admission_done],















      ]















    } else if (viewMode === "college_contact") {















      statsData = [















        ["Metric", "Count"],















        [`Today's Prospects (${effectiveDate})`, telecallerStats.collegeContactsToday],















        [`Calls Made (${effectiveDate})`, telecallerStats.collegeCallsMade],















        ["Interested", telecallerStats.collegeInterested],















        ["Callbacks", telecallerStats.collegeCallbacks],















        ["Pending", telecallerStats.collegePending],















        // Status counts















        ["", ""],















        ["Status Breakdown", ""],















        ["New", telecallerStats.collegeStatusCounts.New],















        ["Interested", telecallerStats.collegeStatusCounts.Interested],















        ["Interested Followup", telecallerStats.collegeStatusCounts["Interested Followup"]],















        ["Proposal To Be Sent", telecallerStats.collegeStatusCounts["Proposal To Be Sent"]],















        ["Proposal Sent", telecallerStats.collegeStatusCounts["Proposal Sent"]],















        ["Training Date Followup", telecallerStats.collegeStatusCounts["Training Date Followup"]],















        ["Qualified", telecallerStats.collegeStatusCounts.Qualified],















        ["Direct Visit", telecallerStats.collegeStatusCounts["Direct Visit"]],















        ["Invalid Contact", telecallerStats.collegeStatusCounts["Invalid Contact"]],















        ["Ringing / Not Reachable", telecallerStats.collegeStatusCounts["Ringing / Not Reachable"]],















        ["Not Interested", telecallerStats.collegeStatusCounts["Not Interested"]],















      ]















    } else if (viewMode === "short_term_course") {















      statsData = [















        ["Metric", "Count"],















        [`Today's Prospects (${effectiveDate})`, telecallerStats.shortTermCourseToday],















        [`Calls Made (${effectiveDate})`, telecallerStats.shortTermCourseCallsMade],















        ["Interested", telecallerStats.shortTermCourseInterested],















        ["Callbacks", telecallerStats.shortTermCourseCallbacks],















        ["Pending", telecallerStats.shortTermCoursePending],















        // Status counts















        ["", ""],















        ["Status Breakdown", ""],















        ["New", telecallerStats.shortTermCourseStatusCounts.New],















        ["Interested", telecallerStats.shortTermCourseStatusCounts.Interested],































        ["Interested-Followup", telecallerStats.shortTermCourseStatusCounts["Interested-Followup"]],

        ["Alumni Batch", telecallerStats.shortTermCourseStatusCounts["Alumni Batch"]],















        ["Qualified", telecallerStats.shortTermCourseStatusCounts.Qualified],















        ["Ringing / Not Reachable", telecallerStats.shortTermCourseStatusCounts["Ringing / Not Reachable"]],















        ["Not Interested", telecallerStats.shortTermCourseStatusCounts["Not Interested"]],















      ]















    }































    const wb = XLSX.utils.book_new()















    const statsWs = XLSX.utils.aoa_to_sheet(statsData)















    XLSX.utils.book_append_sheet(wb, statsWs, "Stats")































    XLSX.writeFile(wb, `telecaller-dashboard-${viewMode}-${effectiveDate}.xlsx`)















  }































  // --- Download prospects by status ---------------------------------















  const downloadProspectsByStatus = (status: string, format: "excel" | "pdf" = "excel") => {















    const effectiveDate = useSingleDate ? singleDate : new Date().toISOString().split("T")[0]































    let filteredProspects: any[] = []































    if (viewMode === "student_admission") {















      filteredProspects = prospects.filter((p) =>















        p.dashboard === "student_admission" &&















        (p.status === status || p.status === status.toLowerCase())















      )















    } else if (viewMode === "college_contact") {















      filteredProspects = prospects.filter((p) =>















        p.dashboard === "college_contact" &&















        (p.outcome === status || p.status === status)















      )















    } else {















      filteredProspects = prospects.filter((p) =>















        (p.dashboard === "short_term_course" || p.dashboard === "edii" || p.prospect_type === "short_term_course" || p.prospect_type === "edii") &&















        (p.outcome === status || p.status === status)















      )















    }































    // Filter by selected date















    filteredProspects = filteredProspects.filter((p) => {















      const assignment = assignments.find((a: any) => a.prospect_id === p.numericId)















      if (!assignment) return false















      return assignment.assigned_date === effectiveDate















    })































    if (format === "pdf") {















      const doc = new jsPDF()















      doc.setFontSize(18)















      doc.text(`${viewMode.replace(/_/g, " ").toUpperCase()} - ${status} Prospects`, 14, 22)















      doc.setFontSize(11)















      doc.text(`Date: ${effectiveDate}`, 14, 30)















      doc.text(`Total: ${filteredProspects.length}`, 14, 38)































      const prospectData = [















        ["Name", "Created Date", "Mobile", "Email", "Course", "Location", "Status", "Outcome", "Calls", "Last Call"],















        ...filteredProspects.map((p) => [















          p.name,
          formatCreatedDateTime(p.createdAt),















          p.mobile,















          p.email || "",















          p.courseInterest,















          p.location,















          p.status,















          p.outcome || "",















          p.totalCalls,















          p.lastCallAt ? new Date(p.lastCallAt).toLocaleDateString() : "",















        ]),















      ]































      autoTable(doc, {















        startY: 45,















        head: [["Name", "Created Date", "Mobile", "Email", "Course", "Location", "Status", "Outcome", "Calls", "Last Call"]],















        body: prospectData.slice(1),















        theme: "grid",















        headStyles: { fillColor: [15, 98, 254] },















        styles: { fontSize: 8 },















      })































      doc.save(`${viewMode}-${status}-prospects-${effectiveDate}.pdf`)















    } else {















      const prospectData = [















        ["Name", "Created Date", "Mobile", "Email", "Course Interest", "Location", "Status", "Outcome", "Total Calls", "Last Call", "Comments"],















        ...filteredProspects.map((p) => [















          p.name,
          formatCreatedDateTime(p.createdAt),















          p.mobile,















          p.email || "",















          p.courseInterest,















          p.location,















          resolveStatusForExport(p, p.status),















          p.outcome || "",















          p.totalCalls,















          p.lastCallAt ? new Date(p.lastCallAt).toLocaleDateString() : "",















          p.comments || "",















        ]),















      ]































      const wb = XLSX.utils.book_new()















      const ws = XLSX.utils.aoa_to_sheet(prospectData)















      XLSX.utils.book_append_sheet(wb, ws, `${status} Prospects`)































      XLSX.writeFile(wb, `${viewMode}-${status}-prospects-${effectiveDate}.xlsx`)















    }















  }































  // --- Download status breakdown PDF -------------------------------















  const downloadStatusBreakdownPDF = () => {















    const effectiveDate = useSingleDate ? singleDate : new Date().toISOString().split("T")[0]















    const doc = new jsPDF()































    doc.setFontSize(18)















    doc.text(`${viewMode.replace(/_/g, " ").toUpperCase()} Status Breakdown`, 14, 22)















    doc.setFontSize(11)















    doc.text(`Date: ${effectiveDate}`, 14, 30)































    let statusData: any[] = []















    if (viewMode === "student_admission") {















      statusData = Object.entries(telecallerStats.studentStatusCounts).map(([status, count]) => [















        status.replace(/_/g, " ").replace(/\b\w/g, l => l.toUpperCase()),















        count,















      ])















    } else if (viewMode === "college_contact") {















      statusData = Object.entries(telecallerStats.collegeStatusCounts).map(([status, count]) => [















        status,















        count,















      ])















    } else {















      statusData = Object.entries(telecallerStats.shortTermCourseStatusCounts).map(([status, count]) => [















        status,















        count,















      ])















    }































    autoTable(doc, {















      startY: 40,















      head: [["Status", "Count"]],















      body: statusData,















      theme: "grid",















      headStyles: { fillColor: [15, 98, 254] },















    })































    doc.save(`${viewMode}-status-breakdown-${effectiveDate}.pdf`)















  }































  // --- Sort & filter --------------------------------------------















  const sortedProspects = useMemo(() => {
    if (prospectQueueOrder.length === 0) {
      return sortProspectsByLastCall(prospects, lastCallSortOrder)
    }

    const orderIndex = new Map(prospectQueueOrder.map((id, index) => [id, index]))
    return [...prospects].sort((a, b) => {
      const aIndex = orderIndex.get(String(a.id))
      const bIndex = orderIndex.get(String(b.id))
      if (aIndex !== undefined && bIndex !== undefined) return aIndex - bIndex
      if (aIndex !== undefined) return -1
      if (bIndex !== undefined) return 1
      return 0
    })
  }, [prospects, prospectQueueOrder, lastCallSortOrder])































  const filteredProspects = useMemo(() => {















    const targetDate = useSingleDate ? singleDate : new Date().toISOString().split("T")[0]































    return sortedProspects.filter((prospect) => {















      const dashboard = prospect.dashboard || "student_admission"















      const matchesViewMode =















        (viewMode === "student_admission" && dashboard === "student_admission") ||















        (viewMode === "college_contact" && dashboard === "college_contact") ||















        (viewMode === "short_term_course" && (dashboard === "short_term_course" || dashboard === "edii"))































      if (!matchesViewMode) return false































      const normalizedSearchQuery = searchQuery.toLowerCase()
      const lastCallSearchText = prospect.lastCallAt
        ? (() => {
          const lastCallDate = parseISTDate(prospect.lastCallAt)
          return Number.isNaN(lastCallDate.getTime())
            ? prospect.lastCallAt.toLowerCase()
            : `${prospect.lastCallAt} ${formatISTDateTime(lastCallDate, { dateStyle: "short", timeStyle: "short" })}`.toLowerCase()
        })()
        : ""
      const matchesSearch =
        (prospect.name && prospect.name.toLowerCase().includes(normalizedSearchQuery)) ||
        (prospect.mobile && prospect.mobile.includes(searchQuery)) ||
        (prospect.lead_id && prospect.lead_id.toLowerCase().includes(normalizedSearchQuery)) ||
        lastCallSearchText.includes(normalizedSearchQuery)































      const matchesStatus =















        statusFilter === "all" ||















        normalizeStatus(prospect.status) === normalizeStatus(statusFilter)















      const isAllCourses = !courseFilter || courseFilter.length === 0 || (courseFilter.length === 1 && courseFilter[0] === "all")
        const matchesCourse =
          isAllCourses ||
          courseFilter.some((cf) => {
            if (cf === "Unknown") {
              return !prospect.courseInterest || prospect.courseInterest.trim() === "" || prospect.courseInterest === "Unknown"
            }
            return (
              prospect.courseInterest === cf ||
              normalizeCourseInterest(prospect.courseInterest || "")
                .split(",")
                .map((c: string) => c.trim())
                .filter(Boolean)
                .includes(cf)
            )
          })































      // Lead Source filter: if any selected, prospect must have at least one matching















      const matchesLeadSource =















        leadSourceFilter.length === 0 ||















        leadSourceFilter.some((ls) => (prospect.lead_source || []).includes(ls))































      // Lead Type filter: if any selected, prospect must have at least one matching















      const matchesLeadType =















        leadTypeFilter.length === 0 ||















        leadTypeFilter.some((lt) => (prospect.lead_type || []).includes(lt))































      // Created Date filter
      let matchesCreatedDate = true
      if (createdStartDate || createdEndDate) {
        const raw = prospect.createdAt || prospect.created_at
        if (!raw) {
          matchesCreatedDate = false
        } else {
          const d = new Date(raw)
          if (isNaN(d.getTime())) {
            matchesCreatedDate = false
          } else {
            const y = d.getFullYear()
            const m = String(d.getMonth() + 1).padStart(2, "0")
            const day = String(d.getDate()).padStart(2, "0")
            const pDate = `${y}-${m}-${day}`
            if (createdStartDate && pDate < createdStartDate) matchesCreatedDate = false
            if (createdEndDate && pDate > createdEndDate) matchesCreatedDate = false
          }
        }
      }

      let matchesLastCallDate = true
      if (lastCallStartDate || lastCallEndDate) {
        const raw = prospect.lastCallAt
        if (!raw) {
          matchesLastCallDate = false
        } else {
          const calledAt = parseISTDate(raw)
          const start = lastCallStartDate ? parseISTDate(`${lastCallStartDate}:00`) : null
          const end = lastCallEndDate ? parseISTDate(`${lastCallEndDate}:59.999`) : null
          if (
            Number.isNaN(calledAt.getTime()) ||
            (start && Number.isNaN(start.getTime())) ||
            (end && Number.isNaN(end.getTime()))
          ) {
            matchesLastCallDate = false
          } else {
            if (start && calledAt < start) matchesLastCallDate = false
            if (end && calledAt > end) matchesLastCallDate = false
          }
        }
      }

      // Stat card filter















      let matchesStatCard = true















      if (statCardFilter) {















        const targetDate = useSingleDate ? singleDate : new Date().toISOString().split("T")[0]















        const assignment = assignments.find((a: any) => a.prospect_id === prospect.numericId)















        const prospectCalls = callLogs.filter((cl: any) => cl.prospect_id === prospect.numericId)















        const callsOnDate = prospectCalls.filter((cl: any) => {















          const logDate = new Date(cl.called_at).toISOString().split("T")[0]















          return logDate === targetDate















        })





















        if (countMode === "all") {
          if (statCardFilter === "Total Leads" || statCardFilter.includes("Prospects")) {
            matchesStatCard = true
          } else if (statCardFilter.includes("Calls Made")) {
            matchesStatCard = prospectCalls.length > 0
          } else if (statCardFilter === "Interested") {
            if (viewMode === "college_contact") {
              const statusVal = (prospect.status_after_call ?? prospect.outcome ?? prospect.status ?? prospect.lastStatusAfterCall ?? prospect.lastOutcome ?? "").toString().toLowerCase()
              matchesStatCard = statusVal.includes("interested") || statusVal === "warm" || statusVal === "hot"
            } else if (viewMode === "short_term_course") {
              matchesStatCard = normalizeStatus(prospect.status || prospect.outcome || "") === "interested"
            } else {
              matchesStatCard = normalizeStatus(prospect.status || prospect.outcome || "").includes("interested") || prospect.status === "warm" || prospect.status === "hot"
            }
          } else if (statCardFilter === "Callbacks") {
            matchesStatCard = prospectCalls.some((cl: any) => Boolean(cl.callback_scheduled_at))
          } else if (statCardFilter === "Pending") {
            matchesStatCard =
              (prospect.outcome === "New" ||
                prospect.status === "New" ||
                prospect.status === "new" ||
                (!prospect.outcome && !prospect.status) ||
                (prospect.lead_source && prospect.lead_source.length > 0 && (!prospect.outcome || prospect.outcome === "New"))) &&
              (prospect.totalCalls === 0 || prospectCalls.length === 0)
          } else if (statCardFilter === "Admitted") {
            matchesStatCard = prospect.status === "admission_done"
          } else if (statCardFilter === "Visit Done / Decision Pending") {
            matchesStatCard = prospect.status === "visit_done"
          }
        } else {
          if (statCardFilter === "Total Leads") {
            matchesStatCard = true
          } else if (statCardFilter.includes("Prospects")) {
            matchesStatCard = assignment && assignment.assigned_date === targetDate
          } else if (statCardFilter.includes("Calls Made")) {
            matchesStatCard = callsOnDate.length > 0
          } else if (statCardFilter === "Interested") {
            if (viewMode === "college_contact" && telecallerStats && Array.isArray(telecallerStats.collegeInterestedIds)) {
              matchesStatCard = telecallerStats.collegeInterestedIds.includes(prospect.numericId)
            } else {
              const assignedOnDate = Boolean(assignment && assignment.assigned_date === targetDate)
              const calledOnDate = callsOnDate.length > 0
              if (!assignedOnDate && !calledOnDate) {
                matchesStatCard = false
              } else {
                let statusValue = ""
                if (callsOnDate.length > 0) {
                  const sorted = callsOnDate.slice().sort((a: any, b: any) => new Date(b.called_at).getTime() - new Date(a.called_at).getTime())
                  const latest = sorted[0]
                  statusValue = (latest.status_after_call ?? latest.outcome ?? prospect.status ?? prospect.outcome ?? "").toString()
                } else {
                  statusValue = (prospect.status_after_call ?? prospect.outcome ?? prospect.status ?? prospect.outcome ?? "").toString()
                }
                const normalized = normalizeStatus(statusValue)
                matchesStatCard = viewMode === "short_term_course"
                  ? normalized === "interested"
                  : normalized.includes("interested") && !normalized.includes("warm") && !normalized.includes("hot")
              }
            }
          } else if (statCardFilter === "Callbacks") {
            const prospectCallsOnDate = prospectCalls.filter((cl: any) => {
              const callDate = new Date(cl.called_at).toISOString().split("T")[0]
              return callDate === targetDate && cl.callback_scheduled_at
            })
            matchesStatCard = prospectCallsOnDate.length > 0
          } else if (statCardFilter === "Pending") {
            matchesStatCard = assignment && assignment.assigned_date === targetDate &&
              (prospectCalls.length === 0 ||
                (prospectCalls.length > 0 && prospectCalls[prospectCalls.length - 1].outcome === "New"))
          } else if (statCardFilter === "Admitted") {
            matchesStatCard = assignment && assignment.assigned_date === targetDate &&
              prospect.status === "admission_done"
          } else if (statCardFilter === "Visit Done / Decision Pending") {
            matchesStatCard = assignment && assignment.assigned_date === targetDate &&
              prospect.status === "visit_done"
          }
        }
      }

      const matchesTag =
        !tagFilter ||
        (Array.isArray(prospect.tags) && prospect.tags.includes(tagFilter))

      return matchesSearch && matchesStatus && matchesCourse && matchesLeadSource && matchesLeadType && matchesCreatedDate && matchesLastCallDate && matchesStatCard && matchesTag
    })
  }, [sortedProspects, searchQuery, statusFilter, courseFilter, leadSourceFilter, leadTypeFilter, createdStartDate, createdEndDate, lastCallStartDate, lastCallEndDate, viewMode, callLogs, statCardFilter, assignments, singleDate, useSingleDate, countMode, telecallerStats, tagFilter])















  // --- Pagination logic -------------------------------------------







  const paginatedProspects = useMemo(() => {



    const startIndex = (currentPage - 1) * rowsPerPage



    const endIndex = startIndex + rowsPerPage



    return filteredProspects.slice(startIndex, endIndex)



  }, [filteredProspects, currentPage, rowsPerPage])







  const totalPages = Math.ceil(filteredProspects.length / rowsPerPage)







  const handlePageChange = (page: number) => {



    setCurrentPage(page)



  }







  const handleRowsPerPageChange = (value: number) => {



    setRowsPerPage(value)



    setCurrentPage(1)



  }







  // Reset pagination to page 1 when filters change



  useEffect(() => {



    setCurrentPage(1)



  }, [searchQuery, statusFilter, courseFilter, leadSourceFilter, leadTypeFilter, statCardFilter, createdStartDate, createdEndDate, lastCallStartDate, lastCallEndDate])







  // --- Dynamic column visibility based on data -------------------















  const visibleColumns = useMemo(() => {















    const columns = [















      { key: "index", label: "#", hasData: true, alwaysVisible: true },















      { key: "lead_id", label: "Lead ID", hasData: true, alwaysVisible: true },















      { key: "name", label: "Student Name", hasData: true, alwaysVisible: true },

      { key: "createdAt", label: "Created Date", hasData: true, alwaysVisible: true },















      { key: "parentName", label: "Point of Contact", hasData: false },















      { key: "mobile", label: "Mobile", hasData: true, alwaysVisible: true },















      { key: "altPhone", label: "Alt. Phone 1", hasData: false },















      { key: "altPhone2", label: "Alt. Phone 2", hasData: false },















      { key: "altPhone3", label: "Alt. Phone 3", hasData: false },















      { key: "secondaryEmail", label: "Secondary Email", hasData: false },















      { key: "alternativeEmail", label: "Alt Email", hasData: false },















      { key: "city", label: "City", hasData: false },















      { key: "address", label: "Address", hasData: false },















      { key: "postalCode", label: "Postal Code", hasData: false },















      { key: "designation", label: "Designation", hasData: false },















      ...(viewMode === "student_admission" || viewMode === "short_term_course" ? [] : [
        { key: "collegeName", label: "College Name", hasData: false, alwaysVisible: false },
      ]),















      { key: "location", label: "Location", hasData: false },















      { key: "department", label: "Department", hasData: false },















      ...(viewMode === "college_contact" ? [] : [
        { key: "courseInterest", label: "Course", hasData: true, alwaysVisible: true },
      ]),















      { key: "lead_source", label: "Lead Source", hasData: false },















      { key: "lead_type", label: "Lead Type", hasData: false },

      ...(viewMode === "college_contact" ? [
        { key: "proposed_for", label: "Proposed For", hasData: false },
      ] : []),

      { key: "status", label: "Status", hasData: true, alwaysVisible: true },















      { key: "totalCalls", label: "Calls", hasData: true, alwaysVisible: true },















      { key: "lastCallAt", label: "Last Call", hasData: false },















      { key: "follow_up_date", label: "Follow Up Date", hasData: false },















      { key: "lastReason", label: "Reason / Outcome", hasData: false },















      { key: "lastNotes", label: "Notes", hasData: false },















      { key: "comments", label: "Comments", hasData: false },















      { key: "website", label: "Website", hasData: false },















      { key: "action", label: "Action", hasData: true, alwaysVisible: true },















    ]































    // Check which columns have data in filtered prospects















    columns.forEach((col) => {















      if (col.alwaysVisible) {















        col.hasData = true















        return















      }































      col.hasData = filteredProspects.some((prospect) => {















        const value = prospect[col.key as keyof typeof prospect]















        if (Array.isArray(value)) {















          return value.length > 0















        }















        return value !== null && value !== undefined && value !== "" && value !== "—"















      })















    })































    if (viewMode === "college_contact") {
      // Ensure collegeName always appears in college_contact mode
      const collegeNameCol = columns.find((col) => col.key === "collegeName")
      if (collegeNameCol) {
        collegeNameCol.hasData = true
      }
    }

    let finalColumns = columns.filter((col) => col.hasData)

    if (viewMode === "college_contact") {
      finalColumns = finalColumns.filter((col) => col.key !== "name")

      const collegeColIndex = finalColumns.findIndex((col) => col.key === "collegeName")
      if (collegeColIndex > -1) {
        const [collegeCol] = finalColumns.splice(collegeColIndex, 1)

        const leadIdIndex = finalColumns.findIndex((col) => col.key === "lead_id")
        finalColumns.splice(leadIdIndex > -1 ? leadIdIndex + 1 : 0, 0, collegeCol)
      }
    }

    return finalColumns
  }, [filteredProspects, viewMode])































  // --- Handle call outcome --------------------------------------















  const handleCall = (prospect: any) => {
    setSelectedProspect(prospect)
    setIsCallPanelOpen(true)
    setIsModalOpen(false)
  }

  const handleCallPanelEnded = (result: { duration: number; recordingUrl?: string | null; callSid?: string }) => {
    setCallSessionData(result)
    setIsCallPanelOpen(false)
    setIsModalOpen(true)
  }


































  // --- Handle Salesforce email send-and-go ----------------------
  const handleEmail = (prospect: any) => {
    setEmailProspect({
      id: prospect.numericId,
      name: prospect.name,
      email: prospect.email,
      leadId: prospect.lead_id,
    })
    setIsEmailOpen(true)
  }

  // --- Handle WhatsApp send-and-go ------------------------------















  const handleWhatsApp = (prospect: any) => {















    setWhatsappProspect({















      id: prospect.numericId,















      name: prospect.name,















      mobile: prospect.mobile,
      altPhone: prospect.altPhone,
      altPhone2: prospect.altPhone2,
      altPhone3: prospect.altPhone3,















    })















    setIsWhatsAppOpen(true)















  }































  // --- Handle edit prospect -------------------------------------















  const handleEdit = (prospect: any) => {















    setEditingProspect(prospect)















    setIsEditModalOpen(true)















  }































  // --- Handle save edit -----------------------------------------















  const handleSaveEdit = async () => {















    if (!editingProspect) return















    try {















      const targetId = editingProspect.numericId ?? (typeof editingProspect.id === "number" ? editingProspect.id : parseInt(String(editingProspect.id).split('_')[0], 10))
      if (!targetId || isNaN(targetId)) {
        toast({ title: "Save failed", description: "Invalid prospect ID.", variant: "destructive" })
        return
      }

      await prospectsApi.update(targetId, {
        name: editingProspect.name,
        mobile: editingProspect.mobile,
        email: editingProspect.email,
        alt_phone: editingProspect.altPhone,
        alt_phone_2: editingProspect.altPhone2,
        alt_phone_3: editingProspect.altPhone3,
        secondary_email: editingProspect.secondaryEmail,
        alternative_email: editingProspect.alternativeEmail,
        city: editingProspect.city,
        address: editingProspect.address,
        postal_code: editingProspect.postalCode,
        designation: editingProspect.designation,
        parent_name: editingProspect.parentName,
        college_name: editingProspect.collegeName,
        course_interest: editingProspect.courseInterest,
        comments: editingProspect.comments,
        website: editingProspect.website,
        updated_by: user?.id ? Number(user.id) : undefined,
        updated_by_name: user?.name || "Telecaller",
      })

      toast({ title: "Saved", description: "Prospect details updated." })
      await fetchData()
      setIsEditModalOpen(false)
      setEditingProspect(null)
    } catch (err: any) {
      console.error("Save edit failed:", err)
      const errorMsg = err?.message || "Could not update prospect. Please try again."
      toast({ title: "Save failed", description: errorMsg, variant: "destructive" })
    }
  }































  const parseCallbackTime = (time: string) => {















    const match = time.match(/^(\d{1,2}):(\d{2})\s*([AaPp][Mm])$/)















    if (!match) return time















    let hour = Number(match[1])















    const minute = match[2]















    const period = match[3].toUpperCase()















    if (period === "PM" && hour < 12) hour += 12















    if (period === "AM" && hour === 12) hour = 0















    return `${hour.toString().padStart(2, "0")}:${minute}`















  }































  const handleOutcomeSubmit = async (















    status: string,















    data: Record<string, unknown>















  ) => {















    if (!selectedProspect || !user) return































    setSavingId(Number(selectedProspect.numericId))















    try {































      let callbackScheduledAt: string | null = null















      // Schedule callback whenever a callbackDate is provided (regardless of status)















      if (data.callbackDate) {















        const rawTime = (data.callbackTime as string) || "10:00 AM"















        const timeStr = parseCallbackTime(rawTime)















        callbackScheduledAt = `${data.callbackDate}T${timeStr}:00`















      }































      // Build notes — include extra info captured in the modal















      let fullNotes = (data.notes as string) || ""















      if (data.reason) fullNotes += `\n[Reason] ${data.reason}`















      if (data.coursePreference)















        fullNotes += `\n[Course Preference] ${data.coursePreference}`















      if (data.studyMode) fullNotes += `\n[Study Mode] ${data.studyMode}`















      if (data.preferredLocation)















        fullNotes += `\n[Preferred Location] ${data.preferredLocation}`















      if (data.parentAware)















        fullNotes += `\n[Parent Aware] ${data.parentAware}`















      if (data.bestTimeToCall)















        fullNotes += `\n[Best Time] ${data.bestTimeToCall}`















      if (data.institutionName)















        fullNotes += `\n[Enrolled At] ${data.institutionName}`















      if (data.courseConfirmed)















        fullNotes += `\n[Course Confirmed] ${data.courseConfirmed}`































      const leadSource = (data.lead_source as string[]) || selectedProspect.lead_source || []















      const leadType = (data.lead_type as string[]) || selectedProspect.lead_type || []

      const proposedFor = (data.proposed_for as string[]) || selectedProspect.proposed_for || []































      // 1. Mark ALL previous callback logs for this prospect as notification_shown















      try {















        const previousLogs = await callLogsApi.getByProspect(Number(selectedProspect.numericId))















        const previousCallbacks = previousLogs.filter((log: any) => log.callback_scheduled_at)















        await Promise.all(















          previousCallbacks.map((log: any) => callLogsApi.markNotificationShown(log.id))















        )















      } catch (err) {















        console.error("Failed to mark previous callbacks as shown:", err)















      }































      // 2. Create call log















      await callLogsApi.create({















        prospect_id: Number(selectedProspect.numericId),















        telecaller_id: telecallerId,















        assignment_id: selectedProspect.assignmentId,















        outcome: status,















        status_after_call: status,















        reason: (data.reason as string) || null,















        notes: fullNotes.trim() || null,















        // For multi-course rows, the course is already determined by the expanded row.
        // Always use the row's courseInterest so the call log is correctly tagged to the specific course.
        course_interest:
          selectedProspect._isMultiCourseRow
            ? (selectedProspect.courseInterest || null)
            : ((data.coursePreference as string) || (data.courseConfirmed as string) || null),















        callback_scheduled_at: callbackScheduledAt,
        call_duration: (data.call_duration as number) || callSessionData?.duration || undefined,
        recording_url: (data.recording_url as string) || callSessionData?.recordingUrl || undefined,
      })































      // 3. Update prospect — status + lead_source + lead_type + follow_up_date (if callback set)















      // 3. Update prospect — status + lead_source + lead_type + follow_up_date (if callback set)
      // Per-course status is tracked via call_logs and computed dynamically in course_statuses / expandedProspects.
      // Top-level prospect status is also updated so the lead does not remain stuck on "new".
      if (!selectedProspect._isMultiCourseRow) {
        await prospectsApi.update(Number(selectedProspect.numericId), {
          status: status,















          course_interest:















            (data.coursePreference as string) ||















            (data.courseConfirmed as string) ||















            undefined,















          lead_source: leadSource,















          lead_type: leadType,

          proposed_for: proposedFor,














          // Update follow_up_date when a callback is scheduled















          ...(callbackScheduledAt















            ? { follow_up_date: (data.callbackDate as string) }















            : {}),
        })
      } else {
        // Multi-course row: also update top-level status in DB so the lead does not remain "new"
        await prospectsApi.update(Number(selectedProspect.numericId), {
          status: status,
          lead_source: leadSource,
          lead_type: leadType,
          proposed_for: proposedFor,
          ...(callbackScheduledAt ? { follow_up_date: (data.callbackDate as string) } : {}),
        })
      }

      // Optimistic update for immediate feedback in UI
      setProspects((prev: any[]) =>
        prev.map((p: any) => {
          if (p.id === selectedProspect.id) {
            return {
              ...p,
              status: status,
              outcome: status,
              status_after_call: status,
              lastOutcome: status,
              totalCalls: (p.totalCalls || 0) + 1,
              lastCallAt: new Date().toISOString(),
              notes: fullNotes.trim() || p.notes,
              lastNotes: fullNotes.trim() || p.lastNotes,
              lastReason: (data.reason as string) || p.lastReason,
              ...(callbackScheduledAt
                ? {
                    follow_up_date: (data.callbackDate as string),
                    callbackDateTime: callbackScheduledAt,
                  }
                : {}),
            }
          }
          return p
        })
      )

      toast({















        title: "Call logged ?",















        description: `${selectedProspect.name} ? Status: ${statusConfig[status]?.label || status}`,















      })































      // 4. Refresh data








      await fetchData({ preserveQueueOrder: true })















      if (typeof window !== "undefined") {















        window.dispatchEvent(new Event("refreshBadgeCounts"))















        window.dispatchEvent(new Event("refreshPendingCallbacks"))















      }















    } catch (err) {















      toast({















        title: "Error saving call",















        description:















          err instanceof Error ? err.message : "Failed to save call outcome",















        variant: "destructive",















      })















    } finally {















      setSavingId(null)















    }















  }































  // --- Export logic --------------------------------------------------

  const exportColumns = [
    { header: "Lead ID", key: "lead_id" },
    { header: viewMode === "college_contact" ? "College Name" : "Student Name", key: viewMode === "college_contact" ? "collegeName" : "name" },
    { header: "Created Date", key: "createdAt" },
    { header: "Mobile", key: "mobile" },
    { header: "Alt Phone 1", key: "altPhone" },
    { header: "Alt Phone 2", key: "altPhone2" },
    { header: "Alt Phone 3", key: "altPhone3" },
    { header: "Email", key: "email" },
    { header: "Secondary Email", key: "secondaryEmail" },
    { header: "Location", key: "location" },
    { header: "City", key: "city" },
    ...(viewMode !== "college_contact" ? [{ header: "Course", key: "courseInterest" }] : []),
    { header: "Lead Source", key: "lead_source" },
    { header: "Lead Type", key: "lead_type" },
    ...(viewMode === "college_contact" ? [{ header: "Proposed For", key: "proposed_for" }] : []),
    { header: "Status", key: "status" },
    { header: "Follow-up Date", key: "follow_up_date" },
    { header: "Callback Date", key: "callbackDateTime" },
    { header: "Last Call Time", key: "lastCallAt" },
    { header: "Comments", key: "comments" },
    { header: "Notes", key: "lastNotes" },
    { header: "Website", key: "website" },
    { header: "Designation", key: "designation" },
    { header: "Point of Contact", key: "parentName" },
    { header: "Department", key: "department" },
    ...(viewMode === "college_contact" ? [{ header: "College Name", key: "collegeName" }] : []),
  ]

  const uniqueExcelColumns = exportColumns.filter(
    (column, index, columns) => columns.findIndex((item) => item.key === column.key) === index,
  )

  const pdfExportColumns = [
    { header: "#", key: "index" },
    { header: "Lead ID", key: "lead_id" },
    { header: viewMode === "college_contact" ? "College Name" : "Student Name", key: viewMode === "college_contact" ? "collegeName" : "name" },
    { header: "Created Date", key: "createdAt" },
    { header: "Point of Contact", key: "parentName" },
    { header: "Mobile", key: "mobile" },
    { header: "Alt Phone 1", key: "altPhone" },
    { header: "Alt Phone 2", key: "altPhone2" },
    { header: "Alt Phone 3", key: "altPhone3" },
    { header: "Secondary Email", key: "secondaryEmail" },
    { header: "Alt Email", key: "alternativeEmail" },
    { header: "Location", key: "location" },
    { header: "City", key: "city" },
    { header: "Address", key: "address" },
    { header: "Postal Code", key: "postalCode" },
    { header: "Designation", key: "designation" },
    ...(viewMode === "college_contact" ? [{ header: "College Name", key: "collegeName" }] : []),
    { header: "Department", key: "department" },
    ...(viewMode !== "college_contact" ? [{ header: "Course", key: "courseInterest" }] : []),
    { header: "Lead Source", key: "lead_source" },
    { header: "Lead Type", key: "lead_type" },
    ...(viewMode === "college_contact" ? [{ header: "Proposed For", key: "proposed_for" }] : []),
    { header: "Status", key: "status" },
    { header: "Calls", key: "totalCalls" },
    { header: "Last Call", key: "lastCallAt" },
    { header: "Follow Up Date", key: "follow_up_date" },
    { header: "Reason / Outcome", key: "lastReason" },
    { header: "Notes", key: "lastNotes" },
    { header: "Comments", key: "comments" },
    { header: "Website", key: "website" },
  ]

  const getPdfVisibleColumns = () => {
    return visibleColumns
      .filter((col) => col.key !== "action")
      .map((col) => ({ ...col, header: col.label === "#" ? "S.No" : col.label }))
  }

  const getPdfExportColumns = () => {
    const columns = pdfExportColumns.map((col) => ({
      key: col.key,
      label: col.header,
      header: col.header,
    }))

    const seenKeys = new Set<string>()
    return columns.filter((col) => {
      if (seenKeys.has(col.key)) return false
      seenKeys.add(col.key)
      return true
    })
  }

  const getPdfRowData = (prospect: any, columns: any[], index: number) => {
    const row: any = {}
    columns.forEach((col) => {
      const label = col.label ?? col.header ?? col.key
      let val: any = col.key === "index" ? index + 1 : prospect[col.key]
      if (col.key === "collegeName") {
        val = prospect.collegeName || prospect.college_name || prospect.name || prospect.organization_name || prospect.institution_name || "-"
      }
      if (col.key === "createdAt") {
        val = formatCreatedDateTime(val)
      }
      if (Array.isArray(val)) val = val.join(", ")
      if (col.key === "status") val = resolveStatusForExport(prospect, val)
      if (["callbackDateTime", "lastCallAt", "follow_up_date"].includes(col.key)) {
        if (val) {
          const date = new Date(val)
          if (!isNaN(date.getTime())) {
            val = date.toLocaleString("en-IN")
          }
        }
      }
      if (val === null || val === undefined || val === "") val = "-"
      row[label] = String(val)
    })
    return row
  }

  const getExportData = (columns = exportColumns) => {
    return filteredProspects.map((prospect) => {
      const row: any = {}
      columns.forEach(col => {
        let val = prospect[col.key]
        if (col.key === "createdAt") {
          val = formatCreatedDateTime(val)
        }
        if (Array.isArray(val)) val = val.join(", ")
        if (col.key === 'status') val = resolveStatusForExport(prospect, val)
        if (col.key === 'callbackDateTime' || col.key === 'lastCallAt' || col.key === 'follow_up_date') {
          if (val) {
            const date = new Date(val)
            if (!isNaN(date.getTime())) {
              val = date.toLocaleDateString('en-IN')
            }
          }
        }
        row[col.header] = val || ""
      })
      return row
    })
  }

  const getPdfExportData = () => {
    return filteredProspects.map((prospect, index) => {
      const row: any = { "#": index + 1 }
      pdfExportColumns.forEach(col => {
        let val: any = prospect[col.key]
        if (col.key === 'index') {
          val = index + 1
        }
        if (col.key === "createdAt") {
          val = formatCreatedDateTime(val)
        }
        if (Array.isArray(val)) val = val.join(", ")
        if (col.key === 'status') val = resolveStatusForExport(prospect, val)
        if (col.key === 'callbackDateTime' || col.key === 'lastCallAt' || col.key === 'follow_up_date') {
          if (val) {
            const date = new Date(val)
            if (!isNaN(date.getTime())) {
              val = date.toLocaleDateString('en-IN')
            }
          }
        }
        if (col.key === 'collegeName') {
          val = prospect.collegeName || prospect.college_name || prospect.name || prospect.organization_name || prospect.institution_name || "-"
        }
        row[col.header] = val || "-"
      })
      return row
    })
  }

  const formatLastCallFilterBoundary = (value: string) => {
    if (!value) return ""
    const date = parseISTDate(`${value}:00`)
    return Number.isNaN(date.getTime())
      ? value
      : formatISTDateTime(date, { dateStyle: "short", timeStyle: "short" })
  }

  const getFiltersText = () => {
    const filters = []
    if (searchQuery) filters.push(`Search: ${searchQuery}`)
    if (statusFilter !== "all") filters.push(`Status: ${statusFilter}`)
    if (courseFilter && courseFilter.length > 0 && !(courseFilter.length === 1 && courseFilter[0] === "all")) filters.push(`Course: ${courseFilter.join(", ")}`)
    if (leadSourceFilter.length > 0) filters.push(`Lead Source: ${leadSourceFilter.join(", ")}`)
    if (leadTypeFilter.length > 0) filters.push(`Lead Type: ${leadTypeFilter.join(", ")}`)
    if (createdStartDate || createdEndDate) {
      if (createdStartDate && createdEndDate && createdStartDate === createdEndDate) {
        filters.push(`Created Date: ${createdStartDate}`)
      } else {
        filters.push(`Created Date: ${createdStartDate || "Start"} to ${createdEndDate || "End"}`)
      }
    }
    if (lastCallStartDate || lastCallEndDate) {
      if (lastCallStartDate && lastCallEndDate && lastCallStartDate === lastCallEndDate) {
        filters.push(`Last Call Date/Time: ${formatLastCallFilterBoundary(lastCallStartDate)}`)
      } else {
        filters.push(`Last Call Date/Time: ${formatLastCallFilterBoundary(lastCallStartDate) || "Start"} to ${formatLastCallFilterBoundary(lastCallEndDate) || "End"}`)
      }
    }
    return filters.length > 0 ? filters.join(" | ") : "No filters applied"
  }

  const handleDownloadExcel = () => {
    try {
      setIsDownloading(true)
      if (selectedExcelColumns.length === 0) {
        toast({ title: "Please select at least one column.", variant: "destructive" })
        return
      }
      const selectedColumns = uniqueExcelColumns.filter((column) => selectedExcelColumns.includes(column.key))
      const data = getExportData(selectedColumns)
      if (data.length === 0) {
        toast({ title: "No data to export", variant: "destructive" })
        return
      }
      const worksheet = XLSX.utils.json_to_sheet(data)
      const workbook = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(workbook, worksheet, "Dashboard Export")
      const dateStr = new Date().toISOString().split("T")[0]
      XLSX.writeFile(workbook, `Dashboard_Export_${dateStr}.xlsx`)
      toast({ title: "Excel downloaded successfully" })
      setIsExcelColumnDialogOpen(false)
    } catch (err) {
      console.error(err)
      toast({ title: "Export failed", description: "Could not generate Excel file.", variant: "destructive" })
    } finally {
      setIsDownloading(false)
    }
  }

  const openExcelColumnDialog = () => {
    setSelectedExcelColumns(uniqueExcelColumns.map((column) => column.key))
    setExcelColumnSearch("")
    setIsExcelColumnDialogOpen(true)
  }

  const handleDownloadPDF = () => {
    try {
      setIsDownloading(true)
      const tableColumns = getPdfExportColumns()
      const data = filteredProspects.map((prospect, index) => getPdfRowData(prospect, tableColumns, index))
      if (data.length === 0) {
        toast({ title: "No data to export", variant: "destructive" })
        setIsDownloading(false)
        return
      }

      const doc = new jsPDF({ orientation: "landscape", format: "a3" })
      const dateStr = new Date().toLocaleString("en-IN")
      const currentDate = new Date().toISOString().split("T")[0]
      const reportTitle = viewMode === "college_contact" ? "College Contacts Export Report" : viewMode === "short_term_course" ? "Short Term Course Export Report" : "Student Admissions Export Report"
      const userName = user?.name ? `${user.name}` : "Telecaller"

      const headerFontSize = 18
      const subHeaderFontSize = 12
      const baseFontSize = Math.max(7, Math.min(9, 11 - Math.floor(tableColumns.length / 4)))
      const tableMargin = 10
      const pageWidth = doc.internal.pageSize.width - tableMargin * 2

      const buildColumnWidths = (columns: typeof tableColumns, rows: any[]) => {
        const charWidth = baseFontSize * 0.45
        const minWidth = 30
        const maxWidth = 120
        const sizes = columns.map((col) => {
          const label = col.label ?? col.header ?? col.key
          const headerLen = label === "#" ? 4 : label.length
          const maxContent = rows.reduce((max, row) => Math.max(max, String(row[label] || "").length), 0)
          const rawWidth = Math.max(headerLen, Math.min(maxContent, 70)) * charWidth + 14
          return Math.min(Math.max(rawWidth, minWidth), maxWidth)
        })
        const totalWidth = sizes.reduce((sum, w) => sum + w, 0)
        if (totalWidth <= pageWidth) return sizes
        const scale = pageWidth / totalWidth
        return sizes.map((w) => Math.max(minWidth, Math.floor(w * scale)))
      }

      const getColumnChunkSections = (columns: typeof tableColumns) => {
        const repeatKeys = ["index", "lead_id", viewMode === "college_contact" ? "collegeName" : "name"]
        const repeatColumns = columns.filter((col) => repeatKeys.includes(col.key))
        const remaining = columns.filter((col) => !repeatKeys.includes(col.key))
        const sampleWidths = buildColumnWidths(columns, data)
        const columnWidthMap = new Map(columns.map((col, idx) => [col.key, sampleWidths[idx]]))
        const sections: any[][] = []
        let cursor = 0
        while (cursor < remaining.length) {
          const section: any[] = [...repeatColumns]
          let sectionWidth = repeatColumns.reduce((sum, col) => sum + (columnWidthMap.get(col.key) ?? 60), 0)
          while (cursor < remaining.length) {
            const nextCol = remaining[cursor]
            const nextWidth = columnWidthMap.get(nextCol.key) ?? 60
            if (section.length > repeatColumns.length && sectionWidth + nextWidth > pageWidth) break
            section.push(nextCol)
            sectionWidth += nextWidth
            cursor += 1
            if (section.length >= 14) break
          }
          if (section.length === repeatColumns.length && remaining[cursor]) {
            section.push(remaining[cursor])
            cursor += 1
          }
          sections.push(section)
        }
        return sections.length === 0 ? [columns] : sections
      }

      const sections = tableColumns.length > 12 ? getColumnChunkSections(tableColumns) : [tableColumns]

      const renderSection = (sectionColumns: any[], pageNumberOffset: number) => {
        const sectionRows = data.map((row) => sectionColumns.map((col) => {
          const label = col.label ?? col.header ?? col.key
          return String(row[label] || "-")
        }))
        const columnHeaders = sectionColumns.map((col) => {
          const label = col.label ?? col.header ?? col.key
          return label === "#" ? "S.No" : label
        })
        const columnWidths = buildColumnWidths(sectionColumns, data)
        const columnStyles = columnWidths.reduce((acc, width, index) => ({ ...acc, [index]: { cellWidth: width } }), {})

        if (pageNumberOffset > 0) doc.addPage()

        autoTable(doc, {
          head: [columnHeaders],
          body: sectionRows,
          startY: 72,
          theme: "grid",
          headStyles: { fillColor: [28, 76, 165], textColor: 255, fontStyle: 'bold' },
          alternateRowStyles: { fillColor: [245, 247, 250] },
          styles: { fontSize: baseFontSize, cellPadding: 2, overflow: 'linebreak', cellWidth: 'wrap', valign: 'middle' },
          columnStyles,
          margin: { top: 72, left: tableMargin, right: tableMargin, bottom: tableMargin },
          tableWidth: 'wrap',
          pageBreak: 'auto',
          didDrawPage: (dataObj) => {
            const pageNumber = dataObj.pageNumber
            doc.setFontSize(8)
            doc.setTextColor(100)
            doc.text(`Page ${pageNumber}`, tableMargin, doc.internal.pageSize.height - 10)
            if (pageNumber === 1) {
              doc.setFontSize(8)
              doc.text(`This report includes all ${data.length} records as per the applied filters.`, tableMargin, doc.internal.pageSize.height - 18)
            }
          },
        })
      }

      doc.setFont("helvetica", "bold")
      doc.setFontSize(headerFontSize)
      doc.text("TATTI CRM", tableMargin, 20)
      doc.setFontSize(subHeaderFontSize)
      doc.text(reportTitle, tableMargin, 34)
      doc.setDrawColor(200)
      doc.setLineWidth(0.5)
      doc.line(tableMargin, 38, doc.internal.pageSize.width - tableMargin, 38)
      doc.setFont("helvetica", "normal")
      doc.setFontSize(9)
      doc.setTextColor(100)
      doc.text(`Exported on: ${dateStr}`, tableMargin, 46)
      doc.text(`Exported by: ${userName}`, tableMargin, 52)
      doc.text(`Total Records: ${data.length}`, tableMargin, 58)
      doc.text(`Filters: ${getFiltersText()}`, tableMargin, 64)

      sections.forEach((section, index) => renderSection(section, index))

      doc.save(`Telecaller_Dashboard_Export_${currentDate}.pdf`)
      toast({ title: "PDF downloaded successfully" })
    } catch (err) {
      console.error(err)
      toast({ title: "Export failed", description: "Could not generate PDF file.", variant: "destructive" })
    } finally {
      setIsDownloading(false)
    }
  }

  // --- Render ---------------------------------------------------















  if (isLoading) {















    return <DashboardSkeleton />















  }































  return (















    <div className="space-y-6">













      {error && (















        <Alert variant="destructive" className="bg-destructive text-destructive-foreground border-none shadow-md">















          <AlertCircle className="h-4 w-4" />















          <AlertTitle>Error</AlertTitle>















          <AlertDescription className="flex items-center justify-between">















            <span>{error}</span>















            <Button















              variant="outline"















              size="sm"















              onClick={() => fetchData()}















              className="h-7 bg-white/10 hover:bg-white/20 border-white/20 text-white"















            >















              <RefreshCw className="h-3 w-3 mr-1" /> Retry















            </Button>















          </AlertDescription>















        </Alert>















      )}















      {/* Page Header */}















      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">















        <div>











          <h1 className="text-xl font-normal ">Dashboard</h1>















          <p className="text-muted-foreground flex items-center gap-2">















            Welcome back, {user?.name}! You have {viewMode === "student_admission" ? telecallerStats.pending : viewMode === "college_contact" ? telecallerStats.collegePending : telecallerStats.shortTermCoursePending} prospects pending today.















          </p>















        </div>















        <div className="flex flex-wrap items-center justify-end gap-3">















          {/* View Toggle */}















          <div className="flex items-center gap-1 bg-muted p-1 rounded-lg">















            <Button















              onClick={() => setViewMode("student_admission")}















              variant={viewMode === "student_admission" ? "default" : "ghost"}















              size="sm"















              className={cn(















                "h-8 text-xs font-medium",















                viewMode === "student_admission" ? "shadow-sm" : "text-muted-foreground"















              )}















            >















              <GraduationCap className="h-3.5 w-3.5 mr-1.5" />















              Student Admission















            </Button>















            {true && (















              <Button















                onClick={() => setViewMode("short_term_course")}















                variant={viewMode === "short_term_course" ? "default" : "ghost"}















                size="sm"















                className={cn(















                  "h-8 text-xs font-medium",















                  viewMode === "short_term_course" ? "shadow-sm" : "text-muted-foreground"















                )}















              >















                <Building2 className="h-3.5 w-3.5 mr-1.5" />















                Short Term Course















              </Button>















            )}















            <Button















              onClick={() => setViewMode("college_contact")}















              variant={viewMode === "college_contact" ? "default" : "ghost"}















              size="sm"















              className={cn(















                "h-8 text-xs font-medium",















                viewMode === "college_contact" ? "shadow-sm" : "text-muted-foreground"















              )}















            >















              <Building2 className="h-3.5 w-3.5 mr-1.5" />















              College Contact















            </Button>















          </div>















          <div className="flex items-center gap-2 flex-wrap">















            <Button















              onClick={() => { setUseSingleDate(!useSingleDate); setCountMode("today"); }}















              variant={useSingleDate ? "default" : "outline"}















              size="sm"















            >















              {useSingleDate ? "Single Date" : "Today"}















            </Button>

            <Button
              onClick={() => { const next = countMode === "all" ? "today" : "all"; setCountMode(next); if (next === "all") setUseSingleDate(false); }}
              variant={countMode === "all" ? "default" : "outline"}
              size="sm"
            >
              All Counts
            </Button>

            {useSingleDate && (















              <div className="flex items-center gap-2 bg-background border border-input rounded-md px-3 shadow-sm h-9">















                <Calendar className="h-4 w-4 text-muted-foreground" />















                <input















                  type="date"















                  value={singleDate}















                  onChange={(e) => setSingleDate(e.target.value)}















                  className="h-8 border-none bg-transparent text-sm focus-visible:outline-none focus:ring-0 w-[130px] cursor-pointer"















                />















              </div>















            )}















            















            <Button onClick={() => fetchData()} variant="outline" size="sm" disabled={isLoading}>















              <RefreshCw className={cn("h-4 w-4 mr-2", isLoading && "animate-spin")} />















              Refresh















            </Button>















            <Button onClick={downloadPDF} variant="outline" size="sm">















              <Download className="h-4 w-4 mr-2" />















              PDF















            </Button>















            <Button onClick={downloadExcel} variant="outline" size="sm">















              <Download className="h-4 w-4 mr-2" />















              Excel















            </Button>















          </div>















        </div>















      </div>































      {/* Stats Cards */}















      <div className={cn(















        "grid gap-3 items-start",















        viewMode === "student_admission" ? "grid-cols-2 lg:grid-cols-3 xl:grid-cols-7" : "grid-cols-2 lg:grid-cols-4"















      )}>















        {statCards.map((stat) => {















          const isCallsMade = stat.title.includes("Calls Made")







          const isCallbacks = stat.title.includes("Callbacks")







          const isInterested = stat.title.includes("Interested")















          return (















            <Card















              key={stat.title}















              className={cn("cursor-pointer hover:shadow-md transition-shadow p-3 gap-0", statCardFilter === stat.title ? "ring-2 ring-primary" : "")}















              onClick={() => handleStatCardClick(stat.title)}















            >















              <CardContent className="p-0">
                <p className="text-lg font-semibold leading-tight">{stat.value}</p>
                <p className="text-xs text-muted-foreground mt-1">{stat.title}</p>
              </CardContent>















            </Card>















          )







        })}















      </div>






























































      {/* Prospects List */}















      <div ref={prospectsRef} id="prospects-list">
        <Card>















          <CardHeader className="pb-4">















            <div className="flex flex-col gap-4">















              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">















                <CardTitle>{viewMode === "student_admission" ? "Today's Prospects" : viewMode === "short_term_course" ? "Short Term Course Prospects" : "College Contacts"}</CardTitle>















                <div className="flex flex-col sm:flex-row items-center gap-2">
                  <div className="relative w-full sm:w-auto">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      placeholder="Search name, mobile, lead ID, or last call date/time..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-9 w-full sm:w-64"
                    />
                  </div>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className="gap-2 w-full sm:w-auto" disabled={isDownloading}>
                        {isDownloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                        <span className="hidden sm:inline">Download</span>
                        <ChevronDown className="h-4 w-4 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-48 p-1" align="end">
                      <div className="flex flex-col gap-1">
                        <Button variant="ghost" className="justify-start gap-2 text-sm font-normal" onClick={openExcelColumnDialog} disabled={isDownloading}>
                          <Download className="h-4 w-4 text-green-600" /> Download Excel
                        </Button>
                      </div>
                    </PopoverContent>
                  </Popover>
                </div>















              </div>































              {/* Filter Row */}















              <div className="flex flex-wrap gap-2 items-center">















                {/* Status Filter */}















                <Select value={statusFilter} onValueChange={setStatusFilter}>















                  <SelectTrigger className="w-full sm:w-44">















                    <SelectValue placeholder="Status" />















                  </SelectTrigger>















                  <SelectContent>















                    <SelectItem value="all">All Status</SelectItem>















                    {viewMode === "short_term_course" ? (















                      <>















                        <SelectItem value="New">New</SelectItem>















                        <SelectItem value="Interested">Interested</SelectItem>















                        <SelectItem value="Interested-Followup">Interested-Followup</SelectItem>
                        <SelectItem value="Alumni Batch">Alumni Batch</SelectItem>















                        <SelectItem value="Qualified">Qualified</SelectItem>















                        <SelectItem value="Ringing / Not Reachable">Ringing / Not Reachable</SelectItem>















                        <SelectItem value="Not Interested">Not Interested</SelectItem>















                      </>















                    ) : viewMode === "college_contact" ? (















                      <>















                        <SelectItem value="New">New</SelectItem>















                        <SelectItem value="Interested">Interested</SelectItem>















                        <SelectItem value="Interested Followup">Interested Followup</SelectItem>















                        <SelectItem value="Proposal To Be Sent">Proposal To Be Sent</SelectItem>















                        <SelectItem value="Proposal Sent">Proposal Sent</SelectItem>















                        <SelectItem value="Training Date Followup">Training Date Followup</SelectItem>















                        <SelectItem value="Qualified">Qualified</SelectItem>















                        <SelectItem value="Ringing / Not Reachable">Ringing / Not Reachable</SelectItem>















                        <SelectItem value="Not Interested">Not Interested</SelectItem>















                        <SelectItem value="Direct Visit">Direct Visit</SelectItem>















                        <SelectItem value="Invalid Contact">Invalid Contact</SelectItem>



















                      </>















                    ) : (















                      <>















                        <SelectItem value="new">New</SelectItem>















                        <SelectItem value="contacted">Contacted</SelectItem>















                        <SelectItem value="warm">Warm</SelectItem>















                        <SelectItem value="hot">Strong Interest / Ready for Counselling</SelectItem>















                        <SelectItem value="visit_scheduled">Visit Planned and Confirmed</SelectItem>















                        <SelectItem value="visit_done">Visit Campus / Decision Awaited</SelectItem>















                        <SelectItem value="admission_done">Admission Successfully Completed</SelectItem>















                        <SelectItem value="cold_not_interested">Cold / Not Interested</SelectItem>















                        <SelectItem value="cold_no_response">Cold / No Response</SelectItem>















                        <SelectItem value="lost">Lost</SelectItem>















                      </>















                    )}















                  </SelectContent>















                </Select>































                {/* Course Filter */}
                <CourseMultiSelect
                  courses={courseOptions}
                  selected={courseFilter}
                  onChange={setCourseFilter}
                  placeholder="All Courses"
                  className="w-full sm:w-40"
                />
                {courseFilter.length > 0 && !courseFilter.includes("all") && (
                  <div className="flex flex-wrap gap-1">
                    {courseFilter.map((c) => (
                      <span
                        key={c}
                        className="inline-flex items-center gap-1 text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full"
                      >
                        {c}
                        <button
                          type="button"
                          onClick={() => setCourseFilter(courseFilter.filter((x) => x !== c))}
                          className="hover:text-destructive cursor-pointer"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                    <button
                      type="button"
                      onClick={() => setCourseFilter([])}
                      className="text-xs text-muted-foreground hover:text-foreground underline cursor-pointer ml-1"
                    >
                      Clear
                    </button>
                  </div>
                )}

                {/* Tag Filter */}
                <TagFilter value={tagFilter} onChange={setTagFilter} className="w-full sm:w-40" />





























                {/* Lead Source Filter */}















                <MultiSelectFilter















                  options={leadSourceOptions}















                  selected={leadSourceFilter}















                  onChange={setLeadSourceFilter}















                  placeholder="Lead Source"















                />































                {/* Lead Type Filter */}















                <MultiSelectFilter















                  options={leadTypeOptionsState}















                  selected={leadTypeFilter}















                  onChange={setLeadTypeFilter}















                  placeholder="Lead Type"















                />































                {/* Created Date Filter */}
                <CreatedDateFilter
                  startDate={createdStartDate}
                  endDate={createdEndDate}
                  preset={createdDatePreset}
                  onChange={(start, end, preset) => {
                    setCreatedStartDate(start)
                    setCreatedEndDate(end)
                    setCreatedDatePreset(preset)
                  }}
                  onClear={() => {
                    setCreatedStartDate("")
                    setCreatedEndDate("")
                    setCreatedDatePreset("all")
                  }}
                />

                <CreatedDateFilter
                  label="Last Call Date/Time"
                  includeTime
                  startDate={lastCallStartDate}
                  endDate={lastCallEndDate}
                  preset={lastCallDatePreset}
                  onChange={(start, end, preset) => {
                    setLastCallStartDate(start)
                    setLastCallEndDate(end)
                    setLastCallDatePreset(preset)
                  }}
                  onClear={() => {
                    setLastCallStartDate("")
                    setLastCallEndDate("")
                    setLastCallDatePreset("all")
                  }}
                />

                {/* Active filter badges */}
                {(createdStartDate || createdEndDate) && (
                  <span className="inline-flex items-center gap-1 text-xs bg-primary/10 text-primary px-2.5 py-1 rounded-full">
                    Created Date: {createdDatePreset !== "custom" && createdDatePreset !== "all"
                      ? (createdDatePreset === "today" ? "Today" : createdDatePreset === "yesterday" ? "Yesterday" : createdDatePreset === "last_7" ? "Last 7 Days" : createdDatePreset === "last_30" ? "Last 30 Days" : createdDatePreset === "this_month" ? "This Month" : createdDatePreset)
                      : createdStartDate === createdEndDate
                        ? createdStartDate
                        : `${createdStartDate || "Start"} to ${createdEndDate || "End"}`}
                    <button
                      type="button"
                      onClick={() => {
                        setCreatedStartDate("")
                        setCreatedEndDate("")
                        setCreatedDatePreset("all")
                      }}
                      className="hover:text-destructive cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}

                {(lastCallStartDate || lastCallEndDate) && (
                  <span className="inline-flex items-center gap-1 text-xs bg-primary/10 text-primary px-2.5 py-1 rounded-full">
                    Last Call Date/Time: {lastCallDatePreset !== "custom" && lastCallDatePreset !== "all"
                      ? (lastCallDatePreset === "today" ? "Today" : lastCallDatePreset === "yesterday" ? "Yesterday" : lastCallDatePreset === "last_7" ? "Last 7 Days" : lastCallDatePreset === "last_30" ? "Last 30 Days" : lastCallDatePreset === "this_month" ? "This Month" : lastCallDatePreset)
                      : lastCallStartDate === lastCallEndDate
                        ? formatLastCallFilterBoundary(lastCallStartDate)
                        : `${formatLastCallFilterBoundary(lastCallStartDate) || "Start"} to ${formatLastCallFilterBoundary(lastCallEndDate) || "End"}`}
                    <button
                      type="button"
                      onClick={() => {
                        setLastCallStartDate("")
                        setLastCallEndDate("")
                        setLastCallDatePreset("all")
                      }}
                      className="hover:text-destructive cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}















                {leadSourceFilter.length > 0 && (















                  <div className="flex flex-wrap gap-1">















                    {leadSourceFilter.map((s) => (















                      <Badge















                        key={s}















                        variant="secondary"















                        className="text-xs cursor-pointer"















                        onClick={() => setLeadSourceFilter(leadSourceFilter.filter((x) => x !== s))}















                      >















                        {s} <X className="h-3 w-3 ml-1" />















                      </Badge>















                    ))}















                  </div>















                )}















                {leadTypeFilter.length > 0 && (















                  <div className="flex flex-wrap gap-1 mt-1">















                    {leadTypeFilter.map((t) => (















                      <Badge















                        key={t}















                        variant="outline"















                        className="text-xs cursor-pointer border-primary/30 text-primary"















                        onClick={() => setLeadTypeFilter(leadTypeFilter.filter((x) => x !== t))}















                      >















                        {t} <X className="h-3 w-3 ml-1" />















                      </Badge>















                    ))}















                  </div>















                )}















              </div>















            </div>















          </CardHeader>























          <CardContent>























            <div className="rounded-lg border" style={{ maxHeight: 'calc(100vh - 220px)', display: 'flex', flexDirection: 'column' }}>























              <div style={{ overflowX: 'auto', overflowY: 'auto', flex: 1, maxHeight: 'calc(100vh - 220px)' }}>























                <Table style={{ minWidth: 'max-content', width: '100%' }}>















                  <TableHeader className="sticky top-0 z-10 bg-slate-50">















                    <TableRow className="bg-slate-50 hover:bg-slate-50">















                      {visibleColumns.map((col) => (















                        <TableHead















                          key={col.key}















                          className={cn(















                            "font-semibold text-slate-600 text-xs",















                            col.key === "index" && "w-10 sticky left-0 z-20 bg-slate-50 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.1)]",















                            col.key === "lead_id" && "min-w-[100px] sticky left-[40px] z-20 bg-slate-50 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.1)]",















                            col.key === "name" && "min-w-[160px] sticky left-[140px] z-20 bg-slate-50 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.1)]",
                            col.key === "collegeName" && viewMode === "college_contact" && "min-w-[160px] sticky left-[140px] z-20 bg-slate-50 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.1)]",
                            col.key === "createdAt" && "min-w-[190px]",















                            col.key === "totalCalls" && "text-center min-w-[60px]",















                            col.key === "action" && "text-right sticky right-0 z-30 bg-slate-50 shadow-[-4px_0_6px_-4px_rgba(0,0,0,0.08)] min-w-[110px]",















                            col.key === "mobile" && "min-w-[130px]",















                            col.key === "altPhone" && "min-w-[130px]",















                            col.key === "altPhone2" && "min-w-[130px]",















                            col.key === "altPhone3" && "min-w-[130px]",















                            col.key === "secondaryEmail" && "min-w-[190px]",















                            col.key === "alternativeEmail" && "min-w-[190px]",















                            col.key === "city" && "min-w-[110px]",















                            col.key === "address" && "min-w-[200px]",















                            col.key === "postalCode" && "min-w-[110px]",















                            col.key === "designation" && "min-w-[140px]",















                            col.key === "collegeName" && "min-w-[160px]",















                            col.key === "location" && "min-w-[120px]",















                            col.key === "department" && "min-w-[140px]",















                            col.key === "courseInterest" && "min-w-[140px]",















                            col.key === "lead_source" && "min-w-[160px]",















                            col.key === "lead_type" && "min-w-[160px]",















                            col.key === "status" && "min-w-[160px]",















                            col.key === "lastCallAt" && "min-w-[130px]",















                            col.key === "follow_up_date" && "min-w-[130px]",















                            col.key === "lastReason" && "min-w-[180px]",















                            col.key === "lastNotes" && "min-w-[200px]",







                            col.key === "comments" && "min-w-[200px]",







                            col.key === "website" && "min-w-[200px]"







                          )}















                        >















                          {col.key === "createdAt" ? (
                            <button
                              type="button"
                              onClick={toggleCreatedTimeSort}
                              className="inline-flex items-center gap-1.5 hover:text-foreground font-semibold focus:outline-none select-none group"
                              title={createdTimeSortOrder === "desc" ? "Sorted: Newest imported first (click for oldest)" : "Sorted: Oldest imported first (click for newest)"}
                            >
                              <span>{col.label}</span>
                              <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground group-hover:text-foreground" />
                            </button>
                          ) : col.key === "lastCallAt" ? (
                            <button
                              type="button"
                              onClick={toggleLastCallSort}
                              className="inline-flex items-center gap-1.5 hover:text-foreground font-semibold focus:outline-none select-none group"
                              title={lastCallSortOrder === "desc" ? "Sorted: Most recently called first (click for oldest)" : "Sorted: Least recently called first (click for newest)"}
                            >
                              <span>{col.label}</span>
                              <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground group-hover:text-foreground" />
                            </button>
                          ) : (
                            col.label
                          )}















                        </TableHead>















                      ))}















                    </TableRow>















                  </TableHeader>















                  <TableBody>















                    {filteredProspects.length === 0 ? (















                      <TableRow>















                        <TableCell colSpan={visibleColumns.length} className="h-24 text-center">















                          <div className="flex flex-col items-center gap-2 text-muted-foreground">















                            <Users className="h-8 w-8" />















                            <p>No prospects found</p>















                          </div>















                        </TableCell>















                      </TableRow>















                    ) : (



                      paginatedProspects.map((prospect, index) => {















                        // For short_term_course, map old student-admission statuses to their STC equivalents.
                        const SA_TO_STC: Record<string, string> = {
                          hot: "Interested",
                          warm: "Interested-Followup",
                          contacted: "Interested",
                          visit_scheduled: "Qualified",
                          visit_done: "Qualified",
                          admission_done: "Qualified",
                          cold: "Not Interested",
                          cold_not_interested: "Not Interested",
                          cold_no_response: "Ringing / Not Reachable",
                          lost: "Not Interested",
                        }
                        const isSTCMode = viewMode === "short_term_course"
                        // Strip any " - CourseName" suffix that may have been accidentally saved
                        // (e.g. "Interested - Wedding Photography" → "Interested")
                        const rawStatusStr: string = prospect.status || prospect.outcome || ""
                        const strippedStatus = rawStatusStr.includes(" - ")
                          ? rawStatusStr.split(" - ")[0].trim()
                          : rawStatusStr
                        const resolvedStatus = (isSTCMode && SA_TO_STC[strippedStatus])
                          ? SA_TO_STC[strippedStatus]
                          : strippedStatus
                        const sc = statusConfig[resolvedStatus] || statusConfig[rawStatusStr] || {















                          label: prospect.status,















                          color: "bg-gray-100 text-gray-800",















                        }























                        const renderCell = (colKey: string) => {







                          switch (colKey) {















                            case "index":



                              return <TableCell key="index" className="font-medium text-slate-400 text-xs w-10 sticky left-0 z-20 bg-white shadow-[2px_0_4px_-2px_rgba(0,0,0,0.1)]">{(currentPage - 1) * rowsPerPage + index + 1}</TableCell>







                            case "lead_id":



                              return <TableCell key="lead_id" className="min-w-[100px] sticky left-[40px] z-20 bg-white shadow-[2px_0_4px_-2px_rgba(0,0,0,0.1)]">



                                <span className="font-mono text-xs text-slate-600 bg-slate-100 px-2 py-0.5 rounded">{prospect.lead_id || "—"}</span>



                              </TableCell>







                            case "name":







                              return (



                                <TableCell key="name" className="min-w-[160px] sticky left-[140px] z-20 bg-white shadow-[2px_0_4px_-2px_rgba(0,0,0,0.1)]">



                                  <div className="flex flex-col">



                                    <span className="font-semibold text-slate-800 text-sm">{prospect.name}</span>



                                    {prospect.callbackDateTime && (



                                      <span className="text-[10px] text-amber-600 flex items-center gap-1 mt-0.5">



                                        <Clock className="h-3 w-3" />



                                        CB: {new Date(prospect.callbackDateTime).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })}



                                      </span>



                                    )}



                                  </div>



                                </TableCell>



                              )















                            case "createdAt":
                              return (
                                <TableCell key="createdAt" className="min-w-[190px]">
                                  <div className="inline-flex items-center gap-1.5 text-xs text-muted-foreground whitespace-nowrap">
                                    <Clock className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                    <span>{formatCreatedDateTime(prospect.createdAt)}</span>
                                  </div>
                                </TableCell>
                              )

                            case "parentName":















                              return <TableCell key="parentName" className="text-sm text-slate-600 min-w-[130px]">{prospect.parentName || <span className="text-slate-300">—</span>}</TableCell>















                            case "mobile":















                              return (















                                <TableCell key="mobile" className="min-w-[130px]">















                                  <span className="font-mono text-sm text-slate-700 bg-slate-100 px-2 py-0.5 rounded">{prospect.mobile}</span>















                                </TableCell>















                              )















                            case "altPhone":















                              return (















                                <TableCell key="altPhone" className="min-w-[130px] p-1">















                                  <InlineEditCell















                                    value={prospect.altPhone || ""}















                                    placeholder="+ alt phone"















                                    type="tel"















                                    readOnly={prospect.is_imported}















                                    onSave={(val) => handleInlineFieldSave(prospect.numericId, "alt_phone", val)}















                                  />















                                </TableCell>















                              )















                            case "altPhone2":















                              return (















                                <TableCell key="altPhone2" className="min-w-[130px] p-1">















                                  <InlineEditCell















                                    value={prospect.altPhone2 || ""}















                                    placeholder="+ alt phone 2"















                                    type="tel"















                                    readOnly={prospect.is_imported}















                                    onSave={(val) => handleInlineFieldSave(prospect.numericId, "alt_phone_2", val)}















                                  />















                                </TableCell>















                              )















                            case "altPhone3":















                              return (















                                <TableCell key="altPhone3" className="min-w-[130px] p-1">















                                  <InlineEditCell















                                    value={prospect.altPhone3 || ""}















                                    placeholder="+ alt phone 3"















                                    type="tel"















                                    readOnly={prospect.is_imported}















                                    onSave={(val) => handleInlineFieldSave(prospect.numericId, "alt_phone_3", val)}















                                  />















                                </TableCell>















                              )















                            case "secondaryEmail":















                              return (















                                <TableCell key="secondaryEmail" className="min-w-[190px] p-1">















                                  <InlineEditCell















                                    value={prospect.secondaryEmail || ""}















                                    placeholder="+ email"















                                    type="email"















                                    readOnly={prospect.is_imported}















                                    onSave={(val) => handleInlineFieldSave(prospect.numericId, "secondary_email", val)}















                                  />















                                </TableCell>















                              )















                            case "alternativeEmail":















                              return (















                                <TableCell key="alternativeEmail" className="min-w-[190px] p-1">















                                  <InlineEditCell















                                    value={prospect.alternativeEmail || ""}















                                    placeholder="+ alt email"















                                    type="email"















                                    readOnly={prospect.is_imported}















                                    onSave={(val) => handleInlineFieldSave(prospect.numericId, "alternative_email", val)}















                                  />















                                </TableCell>















                              )















                            case "city":















                              return (















                                <TableCell key="city" className="min-w-[110px] p-1">















                                  <InlineEditCell















                                    value={prospect.city || ""}















                                    placeholder="+ city"















                                    readOnly={prospect.is_imported}















                                    onSave={(val) => handleInlineFieldSave(prospect.numericId, "city", val)}















                                  />















                                </TableCell>















                              )















                            case "address":















                              return (















                                <TableCell key="address" className="min-w-[200px] p-1">















                                  <InlineEditCell















                                    value={prospect.address || ""}















                                    placeholder="+ address"















                                    readOnly={prospect.is_imported}















                                    onSave={(val) => handleInlineFieldSave(prospect.numericId, "address", val)}















                                    className="max-w-[180px]"















                                  />















                                </TableCell>















                              )















                            case "postalCode":















                              return (















                                <TableCell key="postalCode" className="min-w-[110px] p-1">















                                  <InlineEditCell















                                    value={prospect.postalCode || ""}















                                    placeholder="+ postal"















                                    readOnly={prospect.is_imported}















                                    onSave={(val) => handleInlineFieldSave(prospect.numericId, "postal_code", val)}















                                  />















                                </TableCell>















                              )















                            case "designation":















                              return (















                                <TableCell key="designation" className="min-w-[140px] p-1">















                                  <InlineEditCell















                                    value={prospect.designation || ""}















                                    placeholder="+ designation"















                                    readOnly={prospect.is_imported}















                                    onSave={(val) => handleInlineFieldSave(prospect.numericId, "designation", val)}















                                  />















                                </TableCell>















                              )















                            case "collegeName":
                              const isCollegeMode = viewMode === "college_contact";
                              return (
                                <TableCell
                                  key="collegeName"
                                  className={isCollegeMode ? "min-w-[160px] sticky left-[140px] z-20 bg-white shadow-[2px_0_4px_-2px_rgba(0,0,0,0.1)]" : "min-w-[160px]"}
                                >
                                  <div className="flex flex-col">
                                    <div className={isCollegeMode ? "font-semibold text-slate-800 text-sm" : ""}>
                                      <InlineEditCell
                                        value={prospect.collegeName || ""}
                                        placeholder="+ college"
                                        readOnly={prospect.is_imported}
                                        onSave={(val) => handleInlineFieldSave(prospect.numericId, "college_name", val)}
                                      />
                                    </div>
                                    {isCollegeMode && prospect.callbackDateTime && (
                                      <span className="text-[10px] text-amber-600 flex items-center gap-1 mt-0.5">
                                        <Clock className="h-3 w-3" />
                                        CB: {new Date(prospect.callbackDateTime).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })}
                                      </span>
                                    )}
                                  </div>
                                </TableCell>
                              )













                            case "location":















                              return <TableCell key="location" className="text-sm text-slate-600 min-w-[120px]">{prospect.location || <span className="text-slate-300">—</span>}</TableCell>















                            case "department":















                              return (















                                <TableCell key="department" className="min-w-[140px]">















                                  <span className="text-xs text-slate-600 block max-w-[130px] truncate" title={prospect.department}>{prospect.department || <span className="text-slate-300">—</span>}</span>















                                </TableCell>















                              )















                            case "courseInterest":















                              return (















                                <TableCell key="courseInterest" className="min-w-[140px]">















                                  <span className="text-xs text-slate-700 font-medium">{prospect.courseInterest}</span>















                                </TableCell>















                              )















                            case "lead_source":















                              return (















                                <TableCell key="lead_source">















                                  {prospect.lead_source && prospect.lead_source.length > 0 ? (















                                    <div className="flex flex-col gap-0.5">















                                      {prospect.lead_source.map((s: string) => (















                                        <Badge key={s} variant="secondary" className="text-[10px] w-fit">















                                          {s}















                                        </Badge>















                                      ))}















                                    </div>















                                  ) : (















                                    <span className="text-muted-foreground text-xs">—</span>















                                  )}















                                </TableCell>















                              )















                            case "lead_type":















                              return (















                                <TableCell key="lead_type">















                                  {prospect.lead_type && prospect.lead_type.length > 0 ? (















                                    <div className="flex flex-col gap-0.5">















                                      {prospect.lead_type.map((t: string) => (















                                        <Badge key={t} variant="outline" className="text-[10px] w-fit border-primary/30 text-primary">















                                          {t}















                                        </Badge>















                                      ))}















                                    </div>















                                  ) : (















                                    <span className="text-muted-foreground text-xs">—</span>















                                  )}















                                </TableCell>















                              )















                            case "proposed_for":
                              return (
                                <TableCell key="proposed_for">
                                  {prospect.proposed_for && prospect.proposed_for.length > 0 ? (
                                    <div className="flex flex-col gap-0.5">
                                      {prospect.proposed_for.map((t: string) => (
                                        <Badge key={t} variant="outline" className="text-[10px] w-fit border-amber-500/30 text-amber-600">
                                          {t}
                                        </Badge>
                                      ))}
                                    </div>
                                  ) : (
                                    <span className="text-muted-foreground text-xs">—</span>
                                  )}
                                </TableCell>
                              )

                            case "status":














                              return (















                                <TableCell key="status">















                                  <Badge variant="outline" className={cn(sc.color)}>















                                    {sc.label}















                                  </Badge>















                                </TableCell>















                              )















                            case "totalCalls":















                              return (















                                <TableCell key="totalCalls" className="text-center">















                                  <span className="text-sm font-medium">{prospect.totalCalls}</span>















                                </TableCell>















                              )















                            case "lastCallAt":















                              return (















                                <TableCell key="lastCallAt" className="text-sm text-muted-foreground">















                                  {prospect.lastCallAt
                                    ? formatISTDateTime(prospect.lastCallAt, { dateStyle: "short", timeStyle: "short" })















                                    : "—"}















                                </TableCell>















                              )















                            case "follow_up_date":















                              return (















                                <TableCell key="follow_up_date" className="text-sm">















                                  {prospect.follow_up_date ? (















                                    <span className="text-slate-600 whitespace-nowrap" title="Follow Up Date">















                                      {prospect.follow_up_date}















                                    </span>















                                  ) : (















                                    <span className="text-muted-foreground text-xs">—</span>















                                  )}















                                </TableCell>















                              )















                            case "lastReason":















                              return (















                                <TableCell key="lastReason">















                                  {prospect.lastReason ? (















                                    <span className="text-xs text-slate-700">{prospect.lastReason}</span>















                                  ) : (















                                    <span className="text-muted-foreground text-xs">—</span>















                                  )}















                                </TableCell>















                              )















                            case "lastNotes":















                              return (















                                <TableCell key="lastNotes" className="min-w-[200px]">















                                  {prospect.lastNotes ? (















                                    <span className="text-xs text-slate-600 line-clamp-2" title={prospect.lastNotes}>















                                      {prospect.lastNotes}















                                    </span>















                                  ) : (















                                    <span className="text-muted-foreground text-xs">—</span>















                                  )}















                                </TableCell>















                              )















                            case "comments":















                              return (















                                <TableCell key="comments" className="min-w-[200px] p-1">















                                  <InlineEditCell















                                    value={prospect.comments || ""}















                                    placeholder="+ comments"















                                    readOnly={prospect.is_imported}















                                    onSave={(val) => handleInlineFieldSave(prospect.numericId, "comments", val)}















                                    className="max-w-[180px]"















                                  />















                                </TableCell>















                              )















                            case "website":















                              return (















                                <TableCell key="website" className="min-w-[200px]">















                                  {prospect.website ? (















                                    <a















                                      href={prospect.website}















                                      target="_blank"















                                      rel="noopener noreferrer"















                                      className="text-blue-600 hover:text-blue-800 hover:underline truncate block max-w-[180px]"















                                      title={prospect.website}















                                    >















                                      {prospect.website.length > 25 ? `${prospect.website.substring(0, 25)}...` : prospect.website}















                                    </a>















                                  ) : (















                                    <span className="text-slate-300">—</span>















                                  )}















                                </TableCell>







                              )







                            case "action":







                              return (



                                <TableCell key="action" className="text-right sticky right-0 z-30 bg-white shadow-[-4px_0_6px_-4px_rgba(0,0,0,0.08)] min-w-[150px]">



                                  <div className="flex items-center justify-end gap-2">



                                    <Button



                                      size="sm"



                                      variant="outline"



                                      className="h-8 text-xs"



                                      onClick={() => handleEdit(prospect)}



                                      disabled={savingId !== null}



                                    >



                                      <Edit className="h-3.5 w-3.5 mr-1" />



                                      Edit



                                    </Button>



                                    <Button



                                      size="sm"



                                      variant="outline"



                                      className="h-8 text-xs"



                                      onClick={() => handleWhatsApp(prospect)}



                                      disabled={savingId !== null}



                                      aria-label="Send WhatsApp"



                                    >



                                      <MessageSquare className="h-3.5 w-3.5 mr-1" />



                                      WhatsApp



                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="h-8 text-xs"
                                      onClick={() => handleEmail(prospect)}
                                      disabled={savingId !== null}
                                      aria-label="Send Email"
                                    >
                                      <Mail className="h-3.5 w-3.5 mr-1" />
                                      Email
                                    </Button>



                                    <Button



                                      size="sm"



                                      className="bg-blue-600 hover:bg-blue-700 text-white shadow-sm h-8"



                                      onClick={() => handleCall(prospect)}



                                      disabled={prospect.status === "lost" || savingId !== null}



                                    >



                                      {savingId === prospect.numericId ? (



                                        <Loader2 className="h-4 w-4 mr-1 animate-spin" />



                                      ) : (



                                        <PhoneCall className="h-4 w-4 mr-1" />



                                      )}



                                      Call Now



                                    </Button>



                                  </div>



                                </TableCell>



                              )







                            default:



                              return null







                          }



                        }







                        return (



                          <TableRow



                            key={prospect.id}



                            className={cn(















                              "border-b transition-colors hover:bg-blue-50/30",



                              !prospect._isMultiCourseRow && (index % 2 === 0 ? "bg-white" : "bg-slate-50/50"),



                              prospect._isMultiCourseRow && prospect._courseRowIndex % 2 === 0 && "bg-amber-50/60 hover:bg-amber-100/60",

                              prospect._isMultiCourseRow && prospect._courseRowIndex % 2 !== 0 && "bg-orange-50/50 hover:bg-orange-100/50",















                              prospect.status === "warm" && "bg-warning/10 hover:bg-warning/15",















                              prospect.status === "hot" && "bg-destructive/10 hover:bg-destructive/15"



                            )}



                          >



                            {visibleColumns.map((col) => renderCell(col.key))}



                          </TableRow>



                        )



                      })



                    )}







                  </TableBody>







                </Table>







              </div>







            </div>







            {/* Pagination Bar */}







            <div className="mt-4 flex items-center justify-between">















              <div className="text-sm text-muted-foreground">















                Showing {(currentPage - 1) * rowsPerPage + 1}—{Math.min(currentPage * rowsPerPage, filteredProspects.length)} of {filteredProspects.length} prospects















              </div>















              <div className="flex items-center gap-2">















                <div className="flex items-center gap-2">















                  <span className="text-sm text-muted-foreground">Rows per page:</span>















                  <Select















                    value={rowsPerPage.toString()}















                    onValueChange={(value) => handleRowsPerPageChange(Number(value))}















                  >















                    <SelectTrigger className="h-8 w-[70px]">















                      <SelectValue />















                    </SelectTrigger>















                    <SelectContent>















                      <SelectItem value="5">5</SelectItem>















                      <SelectItem value="10">10</SelectItem>















                    </SelectContent>















                  </Select>















                </div>















                <div className="flex items-center gap-1">















                  <Button















                    variant="outline"











                    size="sm"











                    onClick={() => handlePageChange(currentPage - 1)}











                    disabled={currentPage === 1}











                    className="h-8 w-8 p-0"











                  >











                    <ChevronLeft className="h-4 w-4" />











                  </Button>











                  {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {



                    let pageNum



                    if (totalPages <= 5) {



                      pageNum = i + 1



                    } else if (currentPage <= 3) {



                      pageNum = i + 1



                    } else if (currentPage >= totalPages - 2) {



                      pageNum = totalPages - 4 + i



                    } else {



                      pageNum = currentPage - 2 + i



                    }



                    return (



                      <Button



                        key={pageNum}



                        variant={currentPage === pageNum ? "default" : "outline"}



                        size="sm"



                        onClick={() => handlePageChange(pageNum)}



                        className="h-8 w-8 p-0"



                      >



                        {pageNum}



                      </Button>



                    )



                  })}



                  <Button



                    variant="outline"



                    size="sm"



                    onClick={() => handlePageChange(currentPage + 1)}



                    disabled={currentPage === totalPages || totalPages === 0}



                    className="h-8 w-8 p-0"



                  >



                    <ChevronRight className="h-4 w-4" />



                  </Button>



                </div>



              </div>


            </div>











          </CardContent>







        </Card>
      </div>







      {/* Exotel / Telephony Live Call Panel */}
      <CallPanel
        isOpen={isCallPanelOpen}
        prospect={selectedProspect}
        telecallerId={user?.id ? Number(user.id) : undefined}
        telecallerPhone={user?.mobile || user?.phone || ""}
        onCallEnded={handleCallPanelEnded}
        onClose={() => setIsCallPanelOpen(false)}
      />

      {/* Call Outcome Modal */}



      <CallOutcomeModal



        prospect={selectedProspect}















        open={isModalOpen}















        onOpenChange={setIsModalOpen}















        onSubmit={handleOutcomeSubmit}















        onLeadModeActivate={() => setViewMode("college_contact")}















      />































      {/* WhatsApp Send-and-Go Drawer */}















      <WhatsAppDrawer















        prospect={whatsappProspect}















        open={isWhatsAppOpen}















        onOpenChange={setIsWhatsAppOpen}















        onSent={() => {















          if (typeof window !== "undefined") {















            window.dispatchEvent(new Event("refreshBadgeCounts"))















          }















        }}















      />

      <EmailDrawer
        prospect={emailProspect}
        open={isEmailOpen}
        onOpenChange={setIsEmailOpen}
      />































      <Dialog open={isExcelColumnDialogOpen} onOpenChange={setIsExcelColumnDialogOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Download Excel</DialogTitle>
            <DialogDescription>Select the columns you want to include in the Excel file.</DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search columns..."
                value={excelColumnSearch}
                onChange={(event) => setExcelColumnSearch(event.target.value)}
                className="pl-9"
              />
            </div>

            <div className="flex items-center justify-between border-b pb-3 text-sm">
              <Button
                type="button"
                variant="link"
                className="h-auto p-0"
                onClick={() => setSelectedExcelColumns(uniqueExcelColumns.map((column) => column.key))}
              >
                Select All
              </Button>

              <Button
                onClick={() => setCountMode(countMode === "all" ? "today" : "all")}
                variant={countMode === "all" ? "default" : "outline"}
                size="sm"
              >
                All Counts
              </Button>

              <span className="text-muted-foreground">
                {selectedExcelColumns.length} / {uniqueExcelColumns.length} selected
              </span>
              <Button
                type="button"
                variant="link"
                className="h-auto p-0"
                onClick={() => setSelectedExcelColumns([])}
              >
                Clear All
              </Button>
            </div>

            <div className="grid max-h-64 grid-cols-1 gap-3 overflow-y-auto sm:grid-cols-2">
              {uniqueExcelColumns
                .filter((column) => column.header.toLowerCase().includes(excelColumnSearch.toLowerCase()))
                .map((column) => (
                  <label key={column.key} htmlFor={`excel-column-${column.key}`} className="flex cursor-pointer items-center gap-2 text-sm">
                    <Checkbox
                      id={`excel-column-${column.key}`}
                      checked={selectedExcelColumns.includes(column.key)}
                      onCheckedChange={(checked) => {
                        setSelectedExcelColumns((current) =>
                          checked
                            ? [...current, column.key]
                            : current.filter((key) => key !== column.key),
                        )
                      }}
                    />
                    <span>{column.header}</span>
                  </label>
                ))}
            </div>

            <DialogFooter className="items-center sm:justify-between">
              <span className="text-sm text-muted-foreground">{selectedExcelColumns.length} columns selected</span>
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={() => setIsExcelColumnDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="button" onClick={handleDownloadExcel} disabled={isDownloading} className="gap-2">
                  {isDownloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                  Download Excel
                </Button>
              </div>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Prospect Modal */}















      <Dialog open={isEditModalOpen} onOpenChange={setIsEditModalOpen}>















        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">















          <DialogHeader>















            <DialogTitle>Edit Prospect Details</DialogTitle>















            <DialogDescription>















              Update the contact information and comments for {editingProspect?.name}















            </DialogDescription>















          </DialogHeader>















          <div className="grid gap-4 py-4">















            <div className="grid grid-cols-2 gap-4">















              <div className="space-y-2">















                <Label htmlFor="edit-name">Name</Label>















                <Input















                  id="edit-name"















                  value={editingProspect?.name || ""}















                  onChange={(e) => setEditingProspect({ ...editingProspect, name: e.target.value })}















                />















              </div>















              <div className="space-y-2">















                <Label htmlFor="edit-mobile">Mobile</Label>















                <Input















                  id="edit-mobile"















                  value={editingProspect?.mobile || ""}















                  onChange={(e) => setEditingProspect({ ...editingProspect, mobile: e.target.value })}















                />















              </div>















            </div>















            <div className="grid grid-cols-2 gap-4">















              <div className="space-y-2">















                <Label htmlFor="edit-email">Email</Label>















                <Input















                  id="edit-email"















                  type="email"















                  value={editingProspect?.email || ""}















                  onChange={(e) => setEditingProspect({ ...editingProspect, email: e.target.value })}















                />















              </div>















              <div className="space-y-2">















                <Label htmlFor="edit-altPhone">Alt. Phone 1</Label>















                <Input















                  id="edit-altPhone"















                  value={editingProspect?.altPhone || ""}















                  onChange={(e) => setEditingProspect({ ...editingProspect, altPhone: e.target.value })}















                />















              </div>















            </div>















            <div className="grid grid-cols-2 gap-4">















              <div className="space-y-2">















                <Label htmlFor="edit-altPhone2">Alt. Phone 2</Label>















                <Input















                  id="edit-altPhone2"















                  value={editingProspect?.altPhone2 || ""}















                  onChange={(e) => setEditingProspect({ ...editingProspect, altPhone2: e.target.value })}















                />















              </div>















              <div className="space-y-2">















                <Label htmlFor="edit-altPhone3">Alt. Phone 3</Label>















                <Input















                  id="edit-altPhone3"















                  value={editingProspect?.altPhone3 || ""}















                  onChange={(e) => setEditingProspect({ ...editingProspect, altPhone3: e.target.value })}















                />















              </div>















            </div>















            <div className="grid grid-cols-2 gap-4">















              <div className="space-y-2">















                <Label htmlFor="edit-secondaryEmail">Secondary Email</Label>















                <Input















                  id="edit-secondaryEmail"















                  type="email"















                  value={editingProspect?.secondaryEmail || ""}















                  onChange={(e) => setEditingProspect({ ...editingProspect, secondaryEmail: e.target.value })}















                />















              </div>















              <div className="space-y-2">















                <Label htmlFor="edit-alternativeEmail">Alt Email</Label>















                <Input















                  id="edit-alternativeEmail"















                  type="email"















                  value={editingProspect?.alternativeEmail || ""}















                  onChange={(e) => setEditingProspect({ ...editingProspect, alternativeEmail: e.target.value })}















                />















              </div>















            </div>















            <div className="grid grid-cols-2 gap-4">















              <div className="space-y-2">















                <Label htmlFor="edit-city">City</Label>















                <Input















                  id="edit-city"















                  value={editingProspect?.city || ""}















                  onChange={(e) => setEditingProspect({ ...editingProspect, city: e.target.value })}















                />















              </div>















              <div className="space-y-2">















                <Label htmlFor="edit-collegeName">College Name</Label>















                <Input















                  id="edit-collegeName"















                  value={editingProspect?.collegeName || ""}















                  onChange={(e) => setEditingProspect({ ...editingProspect, collegeName: e.target.value })}















                />















              </div>















            </div>















            <div className="grid grid-cols-2 gap-4">















              <div className="space-y-2">















                <Label htmlFor="edit-designation">Designation</Label>















                <Input















                  id="edit-designation"















                  value={editingProspect?.designation || ""}















                  onChange={(e) => setEditingProspect({ ...editingProspect, designation: e.target.value })}















                />















              </div>















              <div className="space-y-2">















                <Label htmlFor="edit-parentName">Point of Contact</Label>















                <Input















                  id="edit-parentName"















                  value={editingProspect?.parentName || ""}















                  onChange={(e) => setEditingProspect({ ...editingProspect, parentName: e.target.value })}















                />















              </div>















            </div>















            <div className="space-y-2">















              <Label htmlFor="edit-address">Address</Label>















              <Input















                id="edit-address"















                value={editingProspect?.address || ""}















                onChange={(e) => setEditingProspect({ ...editingProspect, address: e.target.value })}















              />















            </div>















            <div className="grid grid-cols-2 gap-4">















              <div className="space-y-2">















                <Label htmlFor="edit-postalCode">Postal Code</Label>















                <Input















                  id="edit-postalCode"















                  value={editingProspect?.postalCode || ""}















                  onChange={(e) => setEditingProspect({ ...editingProspect, postalCode: e.target.value })}















                />















              </div>















              <div className="space-y-2">















                <Label htmlFor="edit-department">Department</Label>















                <Input















                  id="edit-department"















                  value={editingProspect?.department || ""}















                  onChange={(e) => setEditingProspect({ ...editingProspect, department: e.target.value })}















                />















              </div>















            </div>






























            <div className="space-y-2">















              <Label htmlFor="edit-website">Website</Label>















              <Input















                id="edit-website"















                type="url"















                value={editingProspect?.website || ""}















                onChange={(e) => setEditingProspect({ ...editingProspect, website: e.target.value })}















                placeholder="https://example.com"















              />















            </div>















          </div>















          <DialogFooter>















            <Button variant="outline" onClick={() => setIsEditModalOpen(false)}>















              Cancel















            </Button>















            <Button onClick={handleSaveEdit}>















              Save Changes















            </Button>















          </DialogFooter>















        </DialogContent>















      </Dialog>















    </div>















  )















}


