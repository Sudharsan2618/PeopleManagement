"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import Link from "next/link"
import {
  Users,
  Search,
  Filter,
  Plus,
  Upload,
  Download,
  Eye,
  UserCog,
  Archive,
  Edit,
  Trash2,
  MoreHorizontal,
  ChevronLeft,
  ChevronRight,
  Phone,
  MapPin,
  Calendar,
  UserPlus,
  Clock,
  ArrowUpDown,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { Label } from "@/components/ui/label"
import { cn, formatCreatedDateTime } from "@/lib/utils"
import { CreatedDateFilter } from "@/components/ui/created-date-filter"
import {
  type ProspectStatus,
  mockCourses,
} from "@/lib/mock-data"
import { prospectsApi, assignmentsApi, usersApi, coursesApi, adaptApiProspectToUiProspect, adaptApiUserToUiUser, type ProspectListItem } from "@/lib/api-client"
import { useToast } from "@/hooks/use-toast"
import { PageSkeleton } from "@/components/ui/loading-skeletons"
import { ProspectTimelineHistory } from "@/components/prospect-timeline-history"
import { TagFilter } from "@/components/tag-filter"

const statusColors: Record<ProspectStatus, string> = {
  Pending: "bg-[#FCF4D6] text-yellow-800 border-yellow-200",
  InProgress: "bg-[#EDF5FF] text-blue-800 border-blue-200",
  Callback: "bg-[#FCF4D6] text-orange-800 border-orange-200",
  Qualified: "bg-[#DEFBE6] text-green-800 border-green-200",
  NotInterested: "bg-gray-100 text-gray-800 border-gray-200",
  DNC: "bg-[#FFF1F1] text-red-800 border-red-200",
  Enrolled: "bg-emerald-100 text-emerald-800 border-emerald-200",
  Archived: "bg-slate-100 text-slate-800 border-slate-200",
}

const ITEMS_PER_PAGE = 15

// Reverse of the backend→UI status map: a UI status filter expands to the
// backend statuses it covers, so the server can filter by exact status.
const UI_STATUS_TO_BACKEND: Record<string, string[]> = {
  Pending: ["new"],
  InProgress: ["contacted", "visit_done"],
  Callback: ["warm", "visit_scheduled"],
  Qualified: ["hot"],
  NotInterested: ["cold_not_interested"],
  DNC: ["cold_no_response"],
}

export default function AdminProspectsPage() {
  const { toast } = useToast()
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [assignedFilter, setAssignedFilter] = useState<string>("all")
  const [courseFilter, setCourseFilter] = useState<string>("all")
  const [tagFilter, setTagFilter] = useState("")
  const [currentPage, setCurrentPage] = useState(1)
  const [selectedProspect, setSelectedProspect] = useState<any | null>(null)
  const [isDetailOpen, setIsDetailOpen] = useState(false)
  const [selectedProspectIds, setSelectedProspectIds] = useState<number[]>([])
  const [isAssignDialogOpen, setIsAssignDialogOpen] = useState(false)
  const [targetDashboard, setTargetDashboard] = useState<string>("")
  const [targetTelecallerId, setTargetTelecallerId] = useState<string>("")
  const [isAssigning, setIsAssigning] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [createdStartDate, setCreatedStartDate] = useState<string>("")
  const [createdEndDate, setCreatedEndDate] = useState<string>("")
  const [createdDatePreset, setCreatedDatePreset] = useState<string>("all")
  const [createdTimeSortOrder, setCreatedTimeSortOrder] = useState<"desc" | "asc">("desc")

  const toggleCreatedTimeSort = () => {
    setCreatedTimeSortOrder((prev) => (prev === "desc" ? "asc" : "desc"))
    setCurrentPage(1)
  }

  const dashboardOptions = [
    { value: "student_admission", label: "Student Admission" },
    { value: "college_contact", label: "College Contact" },
    { value: "short_term_course", label: "Short Term Course" },
  ]
  const [isProspectDialogOpen, setIsProspectDialogOpen] = useState(false)
  const [editingProspect, setEditingProspect] = useState<any | null>(null)
  const [isBulkEditOpen, setIsBulkEditOpen] = useState(false)
  const [isBulkEditing, setIsBulkEditing] = useState(false)
  const [bulkEditFields, setBulkEditFields] = useState({
    status: "",
    course_interest: "",
    department: "",
    location: "",
    sourced_from: "",
    lead_source: "",
    lead_type: "",
    tags: "",
    comments: "",
    follow_up_date: "",
  })
  const [bulkEditChangedFields, setBulkEditChangedFields] = useState<string[]>([])
  const [prospectFormData, setProspectFormData] = useState({
    name: "",
    mobile: "",
    email: "",
    location: "",
    sourced_from: "",
    status: "new",
    course_interest: "",
    parent_name: "",
    department: "",
    alt_phone: "",
    secondary_email: "",
    city: "",
    address: "",
    postal_code: "",
    designation: "",
    company: "",
    comments: "",
    follow_up_date: "",
    lead_id: "",
    tags: "",
    lead_source: "",
    lead_type: "",
    website: "",
  })
  const [prospects, setProspects] = useState<any[]>([]) // adapted current page
  const [total, setTotal] = useState(0)
  const [stats, setStats] = useState({ total: 0, assigned: 0, qualified: 0, pending: 0 })
  const [telecallers, setTelecallers] = useState<any[]>([])
  const [courses, setCourses] = useState<any[]>([])
  const [dynamicStatuses, setDynamicStatuses] = useState<string[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isFetching, setIsFetching] = useState(false)
  const [isDownloading, setIsDownloading] = useState(false)
  const [isSelectingAllFiltered, setIsSelectingAllFiltered] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Debounce search → the API only fires 350ms after typing stops.
  const [debouncedSearch, setDebouncedSearch] = useState("")
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchQuery.trim()), 350)
    return () => clearTimeout(t)
  }, [searchQuery])

  // Map the current UI filters → server query params.
  const buildParams = useCallback(() => {
    const p: any = { page: currentPage, pageSize: ITEMS_PER_PAGE }
    if (debouncedSearch) p.search = debouncedSearch
    if (statusFilter !== "all") {
      const mapped = UI_STATUS_TO_BACKEND[statusFilter]
      p.status = mapped ? mapped.join(",") : statusFilter
    }
    if (assignedFilter === "unassigned") p.assignment = "unassigned"
    else if (assignedFilter !== "all") p.assignedTo = Number(assignedFilter)
    if (courseFilter && courseFilter !== "all") p.courseInterest = courseFilter
    if (tagFilter) p.tags = tagFilter
    if (createdStartDate) p.startDate = createdStartDate
    if (createdEndDate) p.endDate = createdEndDate
    if (createdTimeSortOrder) {
      p.sortBy = "created_at"
      p.sortOrder = createdTimeSortOrder
    }
    return p
  }, [currentPage, debouncedSearch, statusFilter, assignedFilter, courseFilter, tagFilter, createdTimeSortOrder, createdStartDate, createdEndDate])

  // Convert a server list row into the UI shape the table expects, synthesizing
  // the single-element assignment array the adapter needs from the joined cols.
  const adaptRow = (row: ProspectListItem) => {
    const synthetic =
      row.assigned_to != null
        ? [{
            prospect_id: row.id,
            telecaller_id: row.assigned_to,
            assigned_date: row.assignment_date,
            dashboard: row.assignment_dashboard,
          }]
        : []
    const adapted = adaptApiProspectToUiProspect(row as any, synthetic as any)
    // Ensure website and array fields are directly mapped from the list response
    adapted.website = row.website || ""
    
    // Parse JSON strings if needed for array fields
    const parseArray = (value: any): string[] => {
      if (Array.isArray(value)) return value
      if (typeof value === 'string') {
        try {
          return JSON.parse(value || '[]')
        } catch {
          return []
        }
      }
      return []
    }
    
    adapted.lead_source = parseArray(row.lead_source)
    adapted.lead_type = parseArray(row.lead_type)
    adapted.tags = parseArray(row.tags)
    return adapted
  }

  // Guards against out-of-order responses overwriting fresher data.
  const requestSeq = useRef(0)
  const fetchProspects = useCallback(async () => {
    const seq = ++requestSeq.current
    const res = await prospectsApi.list(buildParams())
    if (seq !== requestSeq.current) return
    setProspects(res.items.map(adaptRow))
    setTotal(res.total)
  }, [buildParams])

  const fetchStats = useCallback(async () => {
    setStats(await prospectsApi.getStats())
  }, [])

  const fetchReference = useCallback(async () => {
    const [apiUsers, apiCourses, apiCourseInterests, apiStatuses] = await Promise.all([
      usersApi.getByRole("telecaller"),
      coursesApi.getAll(),
      prospectsApi.getDistinctCourseInterests(),
      prospectsApi.getDistinctStatuses(),
    ])
    setTelecallers(apiUsers.map(adaptApiUserToUiUser))
    setCourses(apiCourses.filter((course) =>
      course.name?.trim().toLowerCase().replace(/\s+/g, " ") !== "edii wind solar" &&
      course.name?.trim().toLowerCase().replace(/\s+/g, "") !== "ediiwindsolar"
    ))
    // Set courses from distinct course interests in prospects
    if (apiCourseInterests.length > 0) {
      setCourses(apiCourseInterests
        .filter((course) => {
          const normalized = course.trim().toLowerCase().replace(/\s+/g, "")
          return normalized !== "ediiwindsolar"
        })
        .map((course, index) => ({
        id: index,
        code: course,
        name: course,
        })))
    }
    // Set statuses from distinct statuses in prospects
    if (apiStatuses.length > 0) {
      // Map backend statuses to UI statuses
      const uiStatuses = apiStatuses.map(status => {
        const statusMap: Record<string, string> = {
          'new': 'Pending',
          'contacted': 'InProgress',
          'warm': 'Callback',
          'hot': 'Qualified',
          'visit_scheduled': 'Callback',
          'visit_done': 'InProgress',
          'admission_done': 'Enrolled',
          'cold_no_response': 'DNC',
          'cold_not_interested': 'NotInterested',
          'lost': 'Archived',
        }
        return statusMap[status] || status
      })
      // Remove duplicates and filter out empty values
      const uniqueUiStatuses = [...new Set(uiStatuses)].filter(s => s)
      // Update the status filter options dynamically
      if (uniqueUiStatuses.length > 0) {
        // We'll use this to populate the status dropdown
        setDynamicStatuses(uniqueUiStatuses)
      }
    }
  }, [])

  const refreshAfterMutation = useCallback(async () => {
    await Promise.all([fetchProspects(), fetchStats(), fetchReference()])
  }, [fetchProspects, fetchStats, fetchReference])

  // Initial load: reference data + first page + stats.
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        setIsLoading(true)
        await Promise.all([fetchReference(), fetchProspects(), fetchStats()])
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to fetch data")
          toast({
            title: "Error fetching prospects",
            description: err instanceof Error ? err.message : "Please try again.",
            variant: "destructive",
          })
        }
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    })()
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Refetch the page whenever paging/search/filters change (after first paint).
  const didMount = useRef(false)
  useEffect(() => {
    if (!didMount.current) { didMount.current = true; return }
    let cancelled = false
    ;(async () => {
      try {
        setIsFetching(true)
        await fetchProspects()
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to fetch data")
      } finally {
        if (!cancelled) setIsFetching(false)
      }
    })()
    return () => { cancelled = true }
  }, [fetchProspects])

  // Pagination is server-driven now.
  const paginatedProspects = prospects
  const totalPages = Math.max(1, Math.ceil(total / ITEMS_PER_PAGE))

  const handleViewDetails = (prospect: any) => {
    setSelectedProspect(prospect)
    setIsDetailOpen(true)
  }

  const handleSelectProspect = (id: number) => {
    setSelectedProspectIds((prev) =>
      prev.includes(id) ? prev.filter((pId) => pId !== id) : [...prev, id]
    )
  }

  const handleSelectAll = () => {
    const currentPageIds = paginatedProspects.map((prospect) => prospect.id)
    const allCurrentPageSelected =
      currentPageIds.length > 0 &&
      currentPageIds.every((id) => selectedProspectIds.includes(id))

    setSelectedProspectIds((prev) =>
      allCurrentPageSelected
        ? prev.filter((id) => !currentPageIds.includes(id))
        : [...prev, ...currentPageIds.filter((id) => !prev.includes(id))]
    )
  }

  const handleSelectAllFiltered = async () => {
    if (selectedProspectIds.length === total && total > 0) {
      setSelectedProspectIds([])
      return
    }

    try {
      setIsSelectingAllFiltered(true)
      const params = buildParams()
      const { ids } = await prospectsApi.listIds({
        search: params.search,
        status: params.status,
        assignment: params.assignment,
        assignedTo: params.assignedTo,
        courseInterest: params.courseInterest,
        tags: params.tags,
        startDate: params.startDate,
        endDate: params.endDate,
        sortBy: params.sortBy,
        sortOrder: params.sortOrder,
      })
      setSelectedProspectIds(ids)
    } catch (err) {
      toast({
        title: "Could not select all filtered prospects",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "destructive",
      })
    } finally {
      setIsSelectingAllFiltered(false)
    }
  }

  const handleDownloadCSV = async () => {
    let listToExport = selectedProspectIds.length > 0
      ? prospects.filter((p) => selectedProspectIds.includes(p.id))
      : []

    if (selectedProspectIds.length === 0) {
      try {
        setIsDownloading(true)
        const exportParams = buildParams()
        exportParams.page = 1
        exportParams.pageSize = 200

        const firstPage = await prospectsApi.list(exportParams)
        listToExport = firstPage.items.map(adaptRow)

        const totalPagesToFetch = Math.ceil(firstPage.total / exportParams.pageSize)
        for (let page = 2; page <= totalPagesToFetch; page++) {
          const nextPage = await prospectsApi.list({ ...exportParams, page })
          listToExport.push(...nextPage.items.map(adaptRow))
        }
      } catch (err) {
        toast({
          title: "Download failed",
          description: err instanceof Error ? err.message : "Failed to fetch prospects for export.",
          variant: "destructive",
        })
        return
      } finally {
        setIsDownloading(false)
      }
    }

    if (listToExport.length === 0) {
      toast({
        title: "No prospects to download",
        description: "There are no prospects available to export.",
        variant: "destructive",
      })
      return
    }

    const headers = [
      "ID",
      "Name",
      "Created Date",
      "College Name",
      "URL",
      "Lead ID",
      "Mobile",
      "Alt Phone 1",
      "Alt Phone 2",
      "Alt Phone 3",
      "Email",
      "Secondary Email",
      "Alt Email",
      "City",
      "Address",
      "Postal Code",
      "Designation",
      "Company",
      "Location",
      "Parent Name",
      "Department",
      "Course",
      "Dashboard",
      "Lead Source",
      "Lead Type",
      "Tags",
      "Comments",
      "Follow-up Date",
      "Assigned To",
      "Status",
      "Last Call",
    ]

    const rows = listToExport.map((prospect) => {
      const assignedTc = getAssignedTelecaller(prospect.assignedTo)
      return [
        prospect.id,
        prospect.name || "",
        formatCreatedDateTime(prospect.createdAt),
        prospect.college_name || "",
        prospect.website || "",
        prospect.lead_id || "",
        prospect.mobile || "",
        prospect.altPhone || "",
        prospect.alt_phone_2 || "",
        prospect.alt_phone_3 || "",
        prospect.email || "",
        prospect.secondaryEmail || "",
        prospect.alt_email || "",
        prospect.city || "",
        prospect.address || "",
        prospect.postalCode || "",
        prospect.designation || "",
        prospect.company || "",
        prospect.location || "",
        prospect.parentName || "",
        prospect.department || "",
        prospect.courseInterest || "",
        prospect.dashboard || "",
        prospect.lead_source || "",
        prospect.lead_type || "",
        Array.isArray(prospect.tags) ? prospect.tags.join("; ") : (prospect.tags || ""),
        prospect.comments || "",
        prospect.follow_up_date || "",
        assignedTc?.name || prospect.assigned_to_name || "Unassigned",
        prospect.status || "",
        prospect.lastCall || "",
      ]
    })

    const bom = "\uFEFF"
    const csvContent = [headers, ...rows]
      .map((row) => row.map((v: any) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","))
      .join("\n")

    const blob = new Blob([bom + csvContent], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `prospects_${new Date().toISOString().split("T")[0]}.csv`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)

    toast({
      title: "Download completed",
      description: `Exported ${listToExport.length} prospect(s) with Created Date.`,
    })
  }

  const handleBulkAssign = async () => {
    if (!targetDashboard || !targetTelecallerId || selectedProspectIds.length === 0) {
      if (!targetDashboard) {
        alert("Please select a dashboard before assigning prospects.")
      }
      return
    }

    try {
      setIsAssigning(true)
      const today = new Date().toISOString().split("T")[0]

      // One transactional bulk request instead of N sequential POSTs.
      // assigned_by would come from the session in a real app; using 1 (Admin).
      await assignmentsApi.bulkAssign({
        prospect_ids: selectedProspectIds,
        telecaller_id: parseInt(targetTelecallerId),
        assigned_by: 1,
        assigned_date: today,
        dashboard: targetDashboard,
      })

      await refreshAfterMutation()

      setSelectedProspectIds([])
      setIsAssignDialogOpen(false)
      setTargetTelecallerId("")
    } catch (err) {
      alert("Failed to assign prospects: " + (err instanceof Error ? err.message : "Unknown error"))
    } finally {
      setIsAssigning(false)
    }
  }

  const openBulkEdit = () => {
      setBulkEditFields({
        status: "",
        course_interest: "",
        department: "",
        location: "",
        sourced_from: "",
        lead_source: "",
        lead_type: "",
        tags: "",
        comments: "",
        follow_up_date: "",
      })
      setBulkEditChangedFields([])
      setIsBulkEditOpen(true)
  }

  const updateBulkEditField = (field: keyof typeof bulkEditFields, value: string) => {
      setBulkEditFields((prev) => ({ ...prev, [field]: value }))
      setBulkEditChangedFields((prev) => prev.includes(field) ? prev : [...prev, field])
  }

  const handleBulkEdit = async () => {
      if (selectedProspectIds.length === 0 || bulkEditChangedFields.length === 0) return

      const updatedCount = selectedProspectIds.length
      const dataToSave: Record<string, any> = {}
      bulkEditChangedFields.forEach((field) => {
        const value = bulkEditFields[field as keyof typeof bulkEditFields]
        if (field === "tags" || field === "lead_source" || field === "lead_type") {
          dataToSave[field] = value
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean)
        } else {
          dataToSave[field] = value
        }
      })

      try {
        setIsBulkEditing(true)
        await Promise.all(
          selectedProspectIds.map((prospectId) => prospectsApi.update(prospectId, dataToSave))
        )
        setIsBulkEditOpen(false)
        setSelectedProspectIds([])
        await refreshAfterMutation()
        toast({
          title: "Prospects updated",
          description: `Updated ${updatedCount} selected prospect(s).`,
        })
      } catch (err) {
        toast({
          title: "Bulk edit failed",
          description: err instanceof Error ? err.message : "Failed to update selected prospects.",
          variant: "destructive",
        })
      } finally {
        setIsBulkEditing(false)
      }
  }

  const handleBulkUnassign = async () => {
    if (selectedProspectIds.length === 0) return

    if (!confirm(`Are you sure you want to unassign ${selectedProspectIds.length} selected prospect(s)?`)) {
      return
    }

    try {
      setIsAssigning(true)
      await assignmentsApi.bulkUnassign(selectedProspectIds)
      await refreshAfterMutation()

      setSelectedProspectIds([])
      toast({
        title: "Unassigned",
        description: `Successfully unassigned ${selectedProspectIds.length} prospect(s).`,
      })
    } catch (err) {
      toast({
        title: "Unassign Failed",
        description: err instanceof Error ? err.message : "Unknown error",
        variant: "destructive",
      })
    } finally {
      setIsAssigning(false)
    }
  }

  const handleBulkDelete = async () => {
    if (selectedProspectIds.length === 0) return

    if (!confirm(`Are you sure you want to delete ${selectedProspectIds.length} prospects? This action cannot be undone.`)) {
      return
    }

    try {
      setIsDeleting(true)

      let successCount = 0
      let failedIds: number[] = []

      await Promise.all(
        selectedProspectIds.map(async (prospectId) => {
          try {
            await prospectsApi.delete(Number(prospectId))
            successCount++
          } catch (err) {
            failedIds.push(Number(prospectId))
          }
        })
      )

      await refreshAfterMutation()
      setSelectedProspectIds([])

      if (failedIds.length > 0) {
        toast({
          title: "Partial Success",
          description: `Deleted ${successCount} prospects. ${failedIds.length} prospects not found or already deleted.`,
          variant: "destructive"
        })
      } else {
        toast({
          title: "Success",
          description: `Successfully deleted ${successCount} prospects.`,
        })
      }
    } catch (err) {
      toast({
        title: "Delete Failed",
        description: err instanceof Error ? err.message : "Unknown error",
        variant: "destructive"
      })
    } finally {
      setIsDeleting(false)
    }
  }

  const getAssignedTelecaller = (id?: string) => {
    if (!id) return null
    return telecallers.find((tc) => tc.id === id)
  }

  if (isLoading) {
    return <PageSkeleton />
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-destructive">Error: {error}</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-normal ">Prospect Management</h1>
          <p className="text-muted-foreground">
            View and manage all prospects in the database
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" asChild>
            <Link href="/admin/prospects/import">
              <Upload className="h-4 w-4 mr-2" />
              Import CSV
            </Link>
          </Button>
          <Button onClick={() => {
            setEditingProspect(null)
            setProspectFormData({
              name: "",
              mobile: "",
              email: "",
              location: "",
              sourced_from: "",
              status: "new",
              course_interest: "",
              parent_name: "",
              department: "",
              alt_phone: "",
              secondary_email: "",
              city: "",
              address: "",
              postal_code: "",
              designation: "",
              company: "",
              comments: "",
              follow_up_date: "",
              lead_id: "",
              tags: "",
              lead_source: "",
              lead_type: "",
              website: "",
            })
            setIsProspectDialogOpen(true)
          }}>
            <Plus className="h-4 w-4 mr-2" />
            Add Prospect
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        <Card className="transition-all duration-200 hover:shadow-md hover:-translate-y-0.5 border border-border/80">
          <CardContent className="p-5">
            <div className="flex items-center gap-4">
              <div className="rounded-xl bg-primary/5 p-3 text-primary">
                <Users className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xl font-normal ">{stats.total.toLocaleString()}</p>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mt-0.5">Total Prospects</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="transition-all duration-200 hover:shadow-md hover:-translate-y-0.5 border border-border/80">
          <CardContent className="p-5">
            <div className="flex items-center gap-4">
              <div className="rounded-xl bg-secondary/5 p-3 text-secondary">
                <UserCog className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xl font-normal ">{stats.assigned.toLocaleString()}</p>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mt-0.5">Assigned</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="transition-all duration-200 hover:shadow-md hover:-translate-y-0.5 border border-border/80">
          <CardContent className="p-5">
            <div className="flex items-center gap-4">
              <div className="rounded-xl bg-emerald-500/10 p-3 text-emerald-600">
                <Users className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xl font-normal ">{stats.qualified}</p>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mt-0.5">Qualified</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="transition-all duration-200 hover:shadow-md hover:-translate-y-0.5 border border-border/80">
          <CardContent className="p-5">
            <div className="flex items-center gap-4">
              <div className="rounded-xl bg-amber-500/10 p-3 text-amber-600">
                <Users className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xl font-normal ">{stats.pending}</p>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mt-0.5">Pending</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search by name, mobile, or location..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value)
                  setCurrentPage(1)
                }}
                className="pl-9"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Select
                value={statusFilter}
                onValueChange={(v) => {
                  setStatusFilter(v)
                  setCurrentPage(1)
                }}
              >
                <SelectTrigger className="w-36">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  {dynamicStatuses.length > 0 ? (
                    dynamicStatuses.map((status) => (
                      <SelectItem key={status} value={status}>
                        {status === "NotInterested" ? "Not Interested" : status}
                      </SelectItem>
                    ))
                  ) : (
                    <>
                      <SelectItem value="Pending">Pending</SelectItem>
                      <SelectItem value="InProgress">In Progress</SelectItem>
                      <SelectItem value="Callback">Callback</SelectItem>
                      <SelectItem value="Qualified">Qualified</SelectItem>
                      <SelectItem value="NotInterested">Not Interested</SelectItem>
                      <SelectItem value="DNC">DNC</SelectItem>
                    </>
                  )}
                </SelectContent>
              </Select>
              <Select
                value={assignedFilter}
                onValueChange={(v) => {
                  setAssignedFilter(v)
                  setCurrentPage(1)
                }}
              >
                <SelectTrigger className="w-40">
                  <SelectValue placeholder="Assigned To" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Telecallers</SelectItem>
                  <SelectItem value="unassigned">Unassigned</SelectItem>
                  {telecallers.map((tc) => (
                    <SelectItem key={tc.id} value={tc.id}>
                      {tc.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                value={courseFilter}
                onValueChange={(v) => {
                  setCourseFilter(v)
                  setCurrentPage(1)
                }}
              >
                <SelectTrigger className="w-36">
                  <SelectValue placeholder="Course" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Courses</SelectItem>
                  {courses.map((course) => (
                    <SelectItem key={course.id} value={course.code}>
                      {course.code}
                    </SelectItem>
                  ))}
                  <SelectItem value="Unknown">Unknown</SelectItem>
                </SelectContent>
              </Select>
              <TagFilter
                value={tagFilter}
                onChange={(v) => {
                  setTagFilter(v)
                  setCurrentPage(1)
                }}
                className="w-[180px]"
              />
              <CreatedDateFilter
                startDate={createdStartDate}
                endDate={createdEndDate}
                preset={createdDatePreset}
                onChange={(start, end, preset) => {
                  setCreatedStartDate(start)
                  setCreatedEndDate(end)
                  setCreatedDatePreset(preset)
                  setCurrentPage(1)
                }}
                onClear={() => {
                  setCreatedStartDate("")
                  setCreatedEndDate("")
                  setCreatedDatePreset("all")
                  setCurrentPage(1)
                }}
              />
              <Button
                variant="outline"
                size="icon"
                onClick={handleDownloadCSV}
                title={isDownloading ? "Preparing prospects download..." : "Download Prospects CSV"}
                disabled={isDownloading}
              >
                <Download className={cn("h-4 w-4", isDownloading && "animate-pulse")} />
              </Button>
              <Button
                variant="outline"
                onClick={handleSelectAllFiltered}
                disabled={isSelectingAllFiltered || total === 0}
                title={
                  selectedProspectIds.length === total && total > 0
                    ? "Clear all selected prospects"
                    : "Select every prospect matching the active filters"
                }
              >
                {isSelectingAllFiltered
                  ? "Selecting..."
                  : selectedProspectIds.length === total && total > 0
                    ? "Clear All"
                    : `Select All (${total})`}
              </Button>
              {selectedProspectIds.length > 0 && (
                <>
                  <Button variant="outline" onClick={openBulkEdit}>
                    <Edit className="h-4 w-4 mr-2" />
                    Edit ({selectedProspectIds.length})
                  </Button>
                  <Button 
                    className="bg-primary" 
                    onClick={() => setIsAssignDialogOpen(true)}
                  >
                    <UserPlus className="h-4 w-4 mr-2" />
                    Assign ({selectedProspectIds.length})
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={handleBulkUnassign}
                    disabled={isAssigning}
                  >
                    Unassign ({selectedProspectIds.length})
                  </Button>
                  <Button 
                    variant="destructive"
                    onClick={handleBulkDelete}
                    disabled={isDeleting}
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    {isDeleting ? "Deleting..." : `Delete (${selectedProspectIds.length})`}
                  </Button>
                </>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Prospects Table */}
      <Card>
        <CardContent className="p-0">
          <div className={cn("overflow-x-auto transition-opacity", isFetching && "opacity-60")}>
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead className="w-12">
                    <input
                      type="checkbox"
                      className="h-4 w-4 rounded border-gray-300"
                      checked={
                        paginatedProspects.length > 0 &&
                        paginatedProspects.every((p) => selectedProspectIds.includes(p.id))
                      }
                      onChange={handleSelectAll}
                      disabled={paginatedProspects.length === 0}
                      title="Select all prospects on this page"
                    />
                  </TableHead>
                  <TableHead className="w-16">ID</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead className="min-w-[190px]">
                    <button
                      type="button"
                      onClick={toggleCreatedTimeSort}
                      className="inline-flex items-center gap-1.5 hover:text-foreground font-semibold focus:outline-none select-none group"
                      title={createdTimeSortOrder === "desc" ? "Sorted: Newest imported first (click for oldest)" : "Sorted: Oldest imported first (click for newest)"}
                    >
                      <span>Created Date</span>
                      <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground group-hover:text-foreground" />
                    </button>
                  </TableHead>
                  <TableHead>College Name</TableHead>
                  <TableHead>URL</TableHead>
                  <TableHead>Lead ID</TableHead>
                  <TableHead>Mobile</TableHead>
                  <TableHead>Alt Phone 1</TableHead>
                  <TableHead>Alt Phone 2</TableHead>
                  <TableHead>Alt Phone 3</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Secondary Email</TableHead>
                  <TableHead>Alt Email</TableHead>
                  <TableHead>City</TableHead>
                  <TableHead>Address</TableHead>
                  <TableHead>Postal Code</TableHead>
                  <TableHead>Designation</TableHead>
                  <TableHead>Company</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Parent Name</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Course</TableHead>
                  <TableHead>Dashboard</TableHead>
                  <TableHead>Lead Source</TableHead>
                  <TableHead>Lead Type</TableHead>
                  <TableHead>Tags</TableHead>
                  <TableHead>Comments</TableHead>
                  <TableHead>Follow-up Date</TableHead>
                  <TableHead>Assigned To</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Last Call</TableHead>
                  <TableHead className="w-20">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedProspects.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={33} className="h-24 text-center">
                      <div className="flex flex-col items-center gap-2 text-muted-foreground">
                        <Users className="h-8 w-8" />
                        <p>No prospects found</p>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedProspects.map((prospect) => {
                    const assignedTc = getAssignedTelecaller(prospect.assignedTo)
                    return (
                      <TableRow key={prospect.id}>
                        <TableCell>
                          <input
                            type="checkbox"
                            className="h-4 w-4 rounded border-gray-300"
                            checked={selectedProspectIds.includes(prospect.id)}
                            onChange={() => handleSelectProspect(prospect.id)}
                          />
                        </TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          {prospect.id}
                        </TableCell>
                        <TableCell className="font-medium">{prospect.name}</TableCell>
                        <TableCell className="min-w-[190px]">
                          <div className="inline-flex items-center gap-1.5 text-xs text-muted-foreground whitespace-nowrap">
                            <Clock className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                            <span>{formatCreatedDateTime(prospect.createdAt)}</span>
                          </div>
                        </TableCell>
                        <TableCell>{prospect.college_name || <span className="text-slate-300">—</span>}</TableCell>
                        <TableCell className="max-w-[200px]">
                          {prospect.website ? (
                            <a
                              href={prospect.website}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blue-600 hover:text-blue-800 hover:underline truncate block"
                              title={prospect.website}
                            >
                              {prospect.website.length > 30 ? `${prospect.website.substring(0, 30)}...` : prospect.website}
                            </a>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          {prospect.lead_id || <span className="text-slate-300">—</span>}
                        </TableCell>
                        <TableCell className="font-mono text-sm">
                          {prospect.mobile}
                        </TableCell>
                        <TableCell className="font-mono text-sm">
                          {prospect.altPhone || <span className="text-slate-300">—</span>}
                        </TableCell>
                        <TableCell className="font-mono text-sm">
                          {prospect.altPhone2 || <span className="text-slate-300">—</span>}
                        </TableCell>
                        <TableCell className="font-mono text-sm">
                          {prospect.altPhone3 || <span className="text-slate-300">—</span>}
                        </TableCell>
                        <TableCell>{prospect.email || <span className="text-slate-300">—</span>}</TableCell>
                        <TableCell>{prospect.secondaryEmail || <span className="text-slate-300">—</span>}</TableCell>
                        <TableCell>{prospect.alternativeEmail || <span className="text-slate-300">—</span>}</TableCell>
                        <TableCell>{prospect.city || <span className="text-slate-300">—</span>}</TableCell>
                        <TableCell className="max-w-[150px] truncate">{prospect.address || <span className="text-slate-300">—</span>}</TableCell>
                        <TableCell className="font-mono text-sm">{prospect.postalCode || <span className="text-slate-300">—</span>}</TableCell>
                        <TableCell className="max-w-[120px] truncate">{prospect.designation || <span className="text-slate-300">—</span>}</TableCell>
                        <TableCell className="max-w-[120px] truncate">{prospect.company || <span className="text-slate-300">—</span>}</TableCell>
                        <TableCell>{prospect.location || <span className="text-slate-300">—</span>}</TableCell>
                        <TableCell>{prospect.parentName || <span className="text-slate-300">—</span>}</TableCell>
                        <TableCell className="max-w-[200px] truncate">{prospect.department || <span className="text-slate-300">—</span>}</TableCell>
                        <TableCell>{prospect.courseInterest || <span className="text-slate-300">—</span>}</TableCell>
                        <TableCell className="capitalize">
                          {(prospect.dashboard?.replace(/_/g, " ") || prospect.prospect_type?.replace(/_/g, " ") || "Student Admission").replace("edii", "Short Term Course").replace("tatti course", "TATTI Course")}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1 max-w-[150px]">
                            {Array.isArray(prospect.lead_source) && prospect.lead_source.length > 0 ? (
                              prospect.lead_source.map((s: string, index: number) => (
                                <Badge key={index} variant="secondary" className="text-[10px] py-0 px-1.5">
                                  {s}
                                </Badge>
                              ))
                            ) : (
                              <span className="text-xs text-muted-foreground italic">—</span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1 max-w-[150px]">
                            {Array.isArray(prospect.lead_type) && prospect.lead_type.length > 0 ? (
                              prospect.lead_type.map((t: string, index: number) => (
                                <Badge key={index} variant="outline" className="text-[10px] py-0 px-1.5 border-primary/30 text-primary">
                                  {t}
                                </Badge>
                              ))
                            ) : (
                              <span className="text-xs text-muted-foreground italic">—</span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1 max-w-[200px]">
                            {Array.isArray(prospect.tags) && prospect.tags.length > 0 ? (
                              prospect.tags.map((tag: string, index: number) => (
                                <Badge key={index} variant="secondary" className="text-[10px] py-0 px-1.5 bg-primary/10 text-primary border-primary/20">
                                  {tag}
                                </Badge>
                              ))
                            ) : (
                              <span className="text-xs text-muted-foreground italic">No tags</span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="max-w-[150px] truncate">{prospect.comments || <span className="text-slate-300">—</span>}</TableCell>
                        <TableCell className="text-sm">{prospect.follow_up_date || <span className="text-slate-300">—</span>}</TableCell>
                        <TableCell>
                          {assignedTc ? (
                            <span className="text-sm">{assignedTc.name}</span>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              Unassigned
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={cn(statusColors[prospect.status as ProspectStatus])}
                          >
                            {prospect.status === "NotInterested"
                              ? "Not Interested"
                              : prospect.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {prospect.lastCallAt
                            ? new Date(prospect.lastCallAt).toLocaleDateString("en-IN")
                            : "-"}
                        </TableCell>
                        <TableCell>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon">
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => handleViewDetails(prospect)}>
                                <Eye className="h-4 w-4 mr-2" />
                                View Details
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => {
                                setEditingProspect(prospect)
                                setProspectFormData({
                                  name: prospect.name,
                                  mobile: prospect.mobile,
                                  email: prospect.email || "",
                                  location: prospect.location || "",
                                  sourced_from: prospect.source || "",
                                  status: prospect.status,
                                  course_interest: prospect.courseInterest || "",
                                  parent_name: prospect.parentName || "",
                                  department: prospect.department || "",
                                  alt_phone: prospect.altPhone || "",
                                  secondary_email: prospect.secondaryEmail || "",
                                  city: prospect.city || "",
                                  address: prospect.address || "",
                                  postal_code: prospect.postalCode || "",
                                  designation: prospect.designation || "",
                                  company: prospect.company || "",
                                  comments: prospect.comments || "",
                                  follow_up_date: prospect.follow_up_date || "",
                                  lead_id: prospect.lead_id || "",
                                  tags: Array.isArray(prospect.tags) ? prospect.tags.join(", ") : "",
                                  lead_source: Array.isArray(prospect.lead_source) ? prospect.lead_source.join(", ") : "",
                                  lead_type: Array.isArray(prospect.lead_type) ? prospect.lead_type.join(", ") : "",
                                  website: prospect.website || "",
                                })
                                setIsProspectDialogOpen(true)
                              }}>
                                <Edit className="h-4 w-4 mr-2" />
                                Edit
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem 
                                className="text-destructive"
                                onClick={async () => {
                                  if (confirm(`Are you sure you want to delete ${prospect.name}?`)) {
                                    try {
                                      await prospectsApi.delete(Number(prospect.id))
                                      toast({ title: "Prospect deleted" })
                                      await refreshAfterMutation()
                                    } catch (err) {
                                      toast({ title: "Error deleting prospect", variant: "destructive" })
                                    }
                                  }
                                }}
                              >
                                <Trash2 className="h-4 w-4 mr-2" />
                                Delete
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between px-4 py-4 border-t">
            <p className="text-sm text-muted-foreground">
              Showing {(currentPage - 1) * ITEMS_PER_PAGE + 1} to{" "}
              {Math.min(currentPage * ITEMS_PER_PAGE, total)} of{" "}
              {total} prospects
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-sm">
                Page {currentPage} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Prospect Detail Dialog */}
      <Dialog open={isDetailOpen} onOpenChange={setIsDetailOpen}>
        <DialogContent className="max-w-4xl max-h-[92vh] overflow-hidden flex flex-col">
          <DialogHeader className="shrink-0">
            <DialogTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Prospect Details
              {selectedProspect && (
                <Badge variant="outline" className={cn("ml-2", statusColors[selectedProspect.status as ProspectStatus])}>
                  {selectedProspect.status}
                </Badge>
              )}
            </DialogTitle>
          </DialogHeader>
          {selectedProspect && (
            <ScrollArea className="flex-1 overflow-y-auto">
              <div className="space-y-6 pr-2 pb-4">
                {/* Basic Info + Assignment side-by-side */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Basic Info */}
                  <div className="border border-border rounded-lg p-4 bg-muted/20">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">Basic Information</h3>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Name</span>
                        <span className="font-medium">{selectedProspect.name}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Mobile</span>
                        <span className="font-medium font-mono">{selectedProspect.mobile}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Email</span>
                        <span className="font-medium truncate max-w-[180px]">{selectedProspect.email || "N/A"}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Location</span>
                        <span className="font-medium">{selectedProspect.location || "N/A"}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">City</span>
                        <span className="font-medium">{selectedProspect.city || "N/A"}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Course Interest</span>
                        <Badge variant="secondary" className="text-xs">{selectedProspect.courseInterest || "N/A"}</Badge>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Lead Source</span>
                        <span className="font-medium text-right">
                          {Array.isArray(selectedProspect.lead_source) ? selectedProspect.lead_source.join(", ") : selectedProspect.lead_source || "N/A"}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Source</span>
                        <span className="font-medium">{selectedProspect.source || "N/A"}</span>
                      </div>
                      {selectedProspect.parentName && (
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Parent Name</span>
                          <span className="font-medium">{selectedProspect.parentName}</span>
                        </div>
                      )}
                      {selectedProspect.website && (
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Website</span>
                          <a href={selectedProspect.website} target="_blank" rel="noopener noreferrer" className="font-medium text-blue-600 hover:underline text-xs truncate max-w-[160px]">
                            {selectedProspect.website}
                          </a>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Assignment Info */}
                  <div className="border border-border rounded-lg p-4 bg-muted/20">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">Assignment & Status</h3>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Assigned To</span>
                        <span className="font-medium">
                          {getAssignedTelecaller(selectedProspect.assignedTo)?.name || "Unassigned"}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Assigned Date</span>
                        <span className="font-medium">
                          {selectedProspect.assignedDate
                            ? new Date(selectedProspect.assignedDate).toLocaleDateString("en-IN")
                            : "N/A"}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Dashboard</span>
                        <span className="font-medium capitalize">
                          {selectedProspect.dashboard?.replace(/_/g, " ") || "N/A"}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Current Status</span>
                        <Badge variant="outline" className={cn("text-xs", statusColors[selectedProspect.status as ProspectStatus])}>
                          {selectedProspect.status}
                        </Badge>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Last Call</span>
                        <span className="font-medium">
                          {selectedProspect.lastCallAt
                            ? new Date(selectedProspect.lastCallAt).toLocaleDateString("en-IN")
                            : "No calls yet"}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Created</span>
                        <span className="font-medium">
                          {selectedProspect.createdAt
                            ? new Date(selectedProspect.createdAt).toLocaleDateString("en-IN")
                            : "N/A"}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Lead ID</span>
                        <span className="font-medium font-mono text-xs">{selectedProspect.lead_id || selectedProspect.leadId || "N/A"}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Full Timeline & Activity History */}
                <ProspectTimelineHistory
                  prospectId={Number(selectedProspect.id)}
                  className="border-0 shadow-none"
                />
              </div>
            </ScrollArea>
          )}
        </DialogContent>
      </Dialog>

      {/* Bulk Edit Dialog */}
      <Dialog open={isBulkEditOpen} onOpenChange={setIsBulkEditOpen}>
        <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit {selectedProspectIds.length} Selected Prospects</DialogTitle>
            <DialogDescription>
              Only fields you enter will be changed. Leave other fields blank.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            {([
              ["status", "Status"],
              ["course_interest", "Course"],
              ["department", "Department"],
              ["location", "Location"],
              ["sourced_from", "Source"],
              ["lead_source", "Lead Source"],
              ["lead_type", "Lead Type"],
              ["tags", "Tags"],
              ["comments", "Comments"],
              ["follow_up_date", "Follow-up Date"],
            ] as const).map(([field, label]) => (
              <div className="grid grid-cols-4 items-center gap-4" key={field}>
                <Label htmlFor={`bulk_${field}`} className="text-right">{label}</Label>
                <Input
                  id={`bulk_${field}`}
                  type={field === "follow_up_date" ? "date" : "text"}
                  value={bulkEditFields[field]}
                  onChange={(e) => updateBulkEditField(field, e.target.value)}
                  className="col-span-3"
                  placeholder={
                    field === "lead_source" || field === "lead_type" || field === "tags"
                      ? "Comma-separated values"
                      : ""
                  }
                />
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsBulkEditOpen(false)}>Cancel</Button>
            <Button
              onClick={handleBulkEdit}
              disabled={isBulkEditing || bulkEditChangedFields.length === 0}
            >
              {isBulkEditing ? "Updating..." : `Update ${selectedProspectIds.length} Prospects`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Assign Dialog */}
      <Dialog open={isAssignDialogOpen} onOpenChange={setIsAssignDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Assign Prospects</DialogTitle>
            <DialogDescription>
              Assign {selectedProspectIds.length} selected prospects to a telecaller.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Select Dashboard</label>
              <Select value={targetDashboard} onValueChange={setTargetDashboard}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose a dashboard..." />
                </SelectTrigger>
                <SelectContent>
                  {dashboardOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Select Telecaller</label>
              <Select value={targetTelecallerId} onValueChange={setTargetTelecallerId}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose a telecaller..." />
                </SelectTrigger>
                <SelectContent>
                  {telecallers.map((tc) => (
                    <SelectItem key={tc.id} value={tc.id.toString()}>
                      {tc.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsAssignDialogOpen(false)}
              disabled={isAssigning}
            >
              Cancel
            </Button>
            <Button
              onClick={handleBulkAssign}
              disabled={!targetDashboard || !targetTelecallerId || isAssigning}
            >
              {isAssigning ? "Assigning..." : "Confirm Assignment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add/Edit Prospect Dialog */}
      <Dialog open={isProspectDialogOpen} onOpenChange={setIsProspectDialogOpen}>
        <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingProspect ? "Edit Prospect" : "Add New Prospect"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="p_name" className="text-right">Name</Label>
              <Input
                id="p_name"
                value={prospectFormData.name || ""}
                onChange={(e) => setProspectFormData({ ...prospectFormData, name: e.target.value })}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="p_lead_id" className="text-right">Lead ID</Label>
              <Input
                id="p_lead_id"
                value={prospectFormData.lead_id || ""}
                onChange={(e) => setProspectFormData({ ...prospectFormData, lead_id: e.target.value })}
                className="col-span-3"
                placeholder="e.g. LEAD-001"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="p_parent" className="text-right">Parent Name</Label>
              <Input
                id="p_parent"
                value={prospectFormData.parent_name || ""}
                onChange={(e) => setProspectFormData({ ...prospectFormData, parent_name: e.target.value })}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="p_department" className="text-right">Department</Label>
              <Input
                id="p_department"
                value={prospectFormData.department || ""}
                onChange={(e) => setProspectFormData({ ...prospectFormData, department: e.target.value })}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="p_mobile" className="text-right">Mobile</Label>
              <Input
                id="p_mobile"
                value={prospectFormData.mobile || ""}
                onChange={(e) => setProspectFormData({ ...prospectFormData, mobile: e.target.value })}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="p_email" className="text-right">Email</Label>
              <Input
                id="p_email"
                value={prospectFormData.email || ""}
                onChange={(e) => setProspectFormData({ ...prospectFormData, email: e.target.value })}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="p_location" className="text-right">Location</Label>
              <Input
                id="p_location"
                value={prospectFormData.location || ""}
                onChange={(e) => setProspectFormData({ ...prospectFormData, location: e.target.value })}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="p_course" className="text-right">Course</Label>
              <Input
                id="p_course"
                value={prospectFormData.course_interest || ""}
                onChange={(e) => setProspectFormData({ ...prospectFormData, course_interest: e.target.value })}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="p_status" className="text-right">Status</Label>
              <Input
                id="p_status"
                value={prospectFormData.status || ""}
                onChange={(e) => setProspectFormData({ ...prospectFormData, status: e.target.value })}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="p_source" className="text-right">Source</Label>
              <Input
                id="p_source"
                value={prospectFormData.sourced_from || ""}
                onChange={(e) => setProspectFormData({ ...prospectFormData, sourced_from: e.target.value })}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="p_lead_source" className="text-right">Lead Source</Label>
              <Input
                id="p_lead_source"
                value={prospectFormData.lead_source || ""}
                onChange={(e) => setProspectFormData({ ...prospectFormData, lead_source: e.target.value })}
                className="col-span-3"
                placeholder="Enter lead sources separated by commas"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="p_lead_type" className="text-right">Lead Type</Label>
              <Input
                id="p_lead_type"
                value={prospectFormData.lead_type || ""}
                onChange={(e) => setProspectFormData({ ...prospectFormData, lead_type: e.target.value })}
                className="col-span-3"
                placeholder="Enter lead types separated by commas"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="p_alt_phone" className="text-right">Alt Phone</Label>
              <Input
                id="p_alt_phone"
                value={prospectFormData.alt_phone || ""}
                onChange={(e) => setProspectFormData({ ...prospectFormData, alt_phone: e.target.value })}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="p_secondary_email" className="text-right">Secondary Email</Label>
              <Input
                id="p_secondary_email"
                value={prospectFormData.secondary_email || ""}
                onChange={(e) => setProspectFormData({ ...prospectFormData, secondary_email: e.target.value })}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="p_city" className="text-right">City</Label>
              <Input
                id="p_city"
                value={prospectFormData.city || ""}
                onChange={(e) => setProspectFormData({ ...prospectFormData, city: e.target.value })}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="p_address" className="text-right">Address</Label>
              <Input
                id="p_address"
                value={prospectFormData.address || ""}
                onChange={(e) => setProspectFormData({ ...prospectFormData, address: e.target.value })}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="p_postal_code" className="text-right">Postal Code</Label>
              <Input
                id="p_postal_code"
                value={prospectFormData.postal_code || ""}
                onChange={(e) => setProspectFormData({ ...prospectFormData, postal_code: e.target.value })}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="p_designation" className="text-right">Designation</Label>
              <Input
                id="p_designation"
                value={prospectFormData.designation || ""}
                onChange={(e) => setProspectFormData({ ...prospectFormData, designation: e.target.value })}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="p_company" className="text-right">Company</Label>
              <Input
                id="p_company"
                value={prospectFormData.company || ""}
                onChange={(e) => setProspectFormData({ ...prospectFormData, company: e.target.value })}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="p_comments" className="text-right">Comments</Label>
              <Input
                id="p_comments"
                value={prospectFormData.comments || ""}
                onChange={(e) => setProspectFormData({ ...prospectFormData, comments: e.target.value })}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="p_follow_up_date" className="text-right">Follow-up Date</Label>
              <Input
                id="p_follow_up_date"
                type="date"
                value={prospectFormData.follow_up_date || ""}
                onChange={(e) => setProspectFormData({ ...prospectFormData, follow_up_date: e.target.value })}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="p_tags" className="text-right">Tags</Label>
              <Input
                id="p_tags"
                value={prospectFormData.tags || ""}
                onChange={(e) => setProspectFormData({ ...prospectFormData, tags: e.target.value })}
                className="col-span-3"
                placeholder="Enter tags separated by commas"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="p_website" className="text-right">Website</Label>
              <Input
                id="p_website"
                value={prospectFormData.website || ""}
                onChange={(e) => setProspectFormData({ ...prospectFormData, website: e.target.value })}
                className="col-span-3"
                placeholder="https://example.com"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsProspectDialogOpen(false)}>Cancel</Button>
            <Button onClick={async () => {
              try {
                // Convert tags from comma-separated string to array
                const tagsArray = prospectFormData.tags 
                  ? prospectFormData.tags.split(',').map(tag => tag.trim()).filter(tag => tag)
                  : []
                
                // Convert lead_source from comma-separated string to array
                const leadSourceArray = prospectFormData.lead_source 
                  ? prospectFormData.lead_source.split(',').map(s => s.trim()).filter(s => s)
                  : []
                
                // Convert lead_type from comma-separated string to array
                const leadTypeArray = prospectFormData.lead_type 
                  ? prospectFormData.lead_type.split(',').map(t => t.trim()).filter(t => t)
                  : []
                
                const dataToSave = {
                  ...prospectFormData,
                  tags: tagsArray,
                  lead_source: leadSourceArray,
                  lead_type: leadTypeArray
                }
                
                if (editingProspect) {
                  await prospectsApi.update(Number(editingProspect.id), dataToSave)
                  toast({ title: "Prospect updated" })
                } else {
                  // In a real app, created_by would be from session
                  await prospectsApi.create({ ...dataToSave, created_by: 1 })
                  toast({ title: "Prospect created" })
                }
                setIsProspectDialogOpen(false)
                await refreshAfterMutation()
              } catch (err) {
                toast({ title: "Error saving prospect", variant: "destructive" })
              }
            }}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  )
}
