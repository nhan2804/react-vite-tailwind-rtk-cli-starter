import React, { useState, useMemo, useRef, useCallback, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Input,
  Select,
  Tag,
  Button,
  Spin,
  Empty,
  Badge,
  Card,
  Pagination,
  Modal,
  Image,
  Switch,
  Slider,
  Checkbox,
} from "antd";
import {
  SearchOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CameraOutlined,
  PictureOutlined,
  FileTextOutlined,
  EyeOutlined,
  EyeInvisibleOutlined,
  SettingOutlined,
  ReloadOutlined,
  UserOutlined,
  MedicineBoxOutlined,
  CheckCircleFilled,
  CloseCircleFilled,
  FileExcelOutlined,
  FileZipOutlined,
  EnvironmentOutlined,
  IdcardOutlined,
  BellOutlined,
  LinkOutlined,
  SoundOutlined,
  AudioMutedOutlined,
  HighlightOutlined,
  StarFilled,
} from "@ant-design/icons";
import { toast } from "react-toastify";
import useSelectedSession from "@modules/exam-sessions/hooks/useSelectedSession";
import useGetExamRecord from "../hooks/query/useGetExamRecord";
import useGetExamRecordSummary from "../hooks/query/useGetExamRecordSummary";
import useUpdateAttendance from "../hooks/mutate/useUpdateAttendance";
import useUpdateCitizenUploadCheck from "../hooks/mutate/useUpdateCitizenUploadCheck";
import useUploadPhoto from "../hooks/mutate/useUploadPhoto";
import useTtsCaller, { DEFAULT_TTS_TEMPLATE } from "../hooks/useTtsCaller";
import { exportHealthExamExcel } from "../services/index";
import CitizenDetailModal from "../components/CitizenDetailModal";
import HealthExamModal from "../components/HealthExamModal";
import ExportPhotosModal from "../components/ExportPhotosModal";
import { CATEGORY_LABELS } from "../constants/documentCategories";
import { BASE_URL } from "@config/axios";

const INLINE_PHOTO_STORAGE_KEY = "nvqs_inline_photo_types";
const INLINE_PHOTO_OPTIONS = [
  { value: "exam_photos", label: "Ảnh khám sơ tuyển" },
  { value: "citizen_docs", label: "Hồ sơ TN tải lên" },
  { value: "tattoo_photos", label: "Ảnh hình xăm" },
];

export const ExamRecordsHomePage = () => {
  const navigate = useNavigate();
  const {
    sessions,
    selectedId: sessionId,
    currentSession,
    selectSession,
    isLoading: isSessionLoading,
  } = useSelectedSession();

  // Filters state
  const [selectedDate, setSelectedDate] = useState("all");
  const [selectedVillage, setSelectedVillage] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState("all"); // 'all' | 'arrived' | 'not_arrived' | 'photographed' | 'not_photographed'
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  // Configurable inline photo types shown on each citizen card (default: Ảnh khám sơ tuyển)
  const [inlinePhotoTypes, setInlinePhotoTypes] = useState(() => {
    try {
      const saved = localStorage.getItem(INLINE_PHOTO_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return ["exam_photos"];
  });

  const handleInlinePhotoTypesChange = (checkedValues) => {
    setInlinePhotoTypes(checkedValues);
    try {
      localStorage.setItem(
        INLINE_PHOTO_STORAGE_KEY,
        JSON.stringify(checkedValues),
      );
    } catch {}
  };

  // Masked CCCD toggle state { [citizenId]: boolean }
  const [revealedCCCDs, setRevealedCCCDs] = useState({});

  // Selected Record ID for Detail Popup Modal
  const [selectedDetailRecordId, setSelectedDetailRecordId_] = useState(null);
  const refDetailModal = useRef();
  const refHealthModal = useRef();
  const refExportPhotosModal = useRef();
  const setSelectedDetailRecordId = useCallback(
    (v, defaultTab = "overview") => {
      setSelectedDetailRecordId_(v);
      if (v) {
        refDetailModal.current?.open(defaultTab);
      }
    },
    [setSelectedDetailRecordId_],
  );

  const toggleMaskCCCD = (id) => {
    setRevealedCCCDs((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // 1. Fetch summary stats & distinct chips with 3s polling to detect new citizen uploads
  const {
    data: summary,
    isLoading: isSummaryLoading,
    refetch: refetchSummary,
  } = useGetExamRecordSummary(
    { sessionId, scheduledDate: selectedDate, village: selectedVillage },
    { refetchInterval: 3000, enabled: !!sessionId },
  );

  // Notify admin in real-time when a citizen uploads new document photos/note
  const lastSeenCitizenUploadRef = useRef(null);
  useEffect(() => {
    const latestTs = summary?.latestCitizenUploadAt;
    if (!latestTs) return;
    if (
      lastSeenCitizenUploadRef.current &&
      latestTs !== lastSeenCitizenUploadRef.current
    ) {
      toast.info("Có thanh niên vừa tải lên dữ liệu/ảnh hồ sơ mới!", {
        toastId: `citizen-upload-${latestTs}`,
      });
    }
    lastSeenCitizenUploadRef.current = latestTs;
  }, [summary?.latestCitizenUploadAt]);

  // 2. Fetch records list with 3s polling for multi-operator & citizen upload sync
  const queryParams = useMemo(
    () => ({
      sessionId,
      scheduledDate: selectedDate,
      village: selectedVillage,
      status: selectedStatus,
      search: debouncedSearch,
      page,
      perPage,
    }),
    [
      sessionId,
      selectedDate,
      selectedVillage,
      selectedStatus,
      debouncedSearch,
      page,
      perPage,
    ],
  );

  const {
    data: recordsData,
    isLoading: isRecordsLoading,
    isFetching,
    refetch: refetchRecords,
  } = useGetExamRecord(queryParams, {
    refetchInterval: 3000,
    enabled: !!sessionId,
  });

  const records = recordsData?.data || [];
  const paginate = recordsData?.paginate || { count: 0, totalPages: 1 };

  // Mutations
  const { mutate: updateAttendance, isLoading: isUpdatingAttendance } =
    useUpdateAttendance();
  const { mutate: updateCitizenUploadCheck, isLoading: isUpdatingCitizenCheck } =
    useUpdateCitizenUploadCheck();
  const { mutate: uploadPhoto } = useUploadPhoto();

  // Text-to-Speech (TTS) caller
  const {
    autoCallNext,
    setAutoCallNext,
    template: ttsTemplate,
    setTemplate: setTtsTemplate,
    rate: ttsRate,
    setRate: setTtsRate,
    voiceURI: ttsVoiceURI,
    setVoiceURI: setTtsVoiceURI,
    voices: ttsVoices,
    isSpeaking,
    speakText,
    speakCitizen,
    stopSpeaking,
  } = useTtsCaller();
  const [isTtsSettingsOpen, setIsTtsSettingsOpen] = useState(false);

  const findNextCitizenToCall = useCallback(
    (excludeId = null) => {
      if (!records || records.length === 0) return null;
      if (excludeId) {
        const currentIdx = records.findIndex((r) => r._id === excludeId);
        if (currentIdx !== -1) {
          for (let i = currentIdx + 1; i < records.length; i++) {
            if (!records[i].attendance?.arrived) {
              return records[i];
            }
          }
        }
      }
      return (
        records.find((r) => r._id !== excludeId && !r.attendance?.arrived) ||
        null
      );
    },
    [records],
  );

  const handleCallNextCitizen = () => {
    const nextRec = findNextCitizenToCall();
    if (!nextRec) {
      toast.info("Không còn thanh niên nào chưa điểm danh trong trang hiện tại");
      return;
    }
    speakCitizen(nextRec);
  };

  // Hidden inputs & state for inline camera capture & photo library selection
  const cameraInputRef = useRef(null);
  const libraryInputRef = useRef(null);
  const [targetRecordId, setTargetRecordId] = useState(null);
  const [uploadingRecordId, setUploadingRecordId] = useState(null);
  const [uploadSource, setUploadSource] = useState(null); // 'camera' | 'library'

  const handleTriggerCamera = (recordId) => {
    setTargetRecordId(recordId);
    if (cameraInputRef.current) {
      cameraInputRef.current.value = "";
      cameraInputRef.current.click();
    }
  };

  const handleTriggerLibrary = (recordId) => {
    setTargetRecordId(recordId);
    if (libraryInputRef.current) {
      libraryInputRef.current.value = "";
      libraryInputRef.current.click();
    }
  };

  const handleFileInputChange = (e, source) => {
    const file = e.target.files?.[0];
    if (!file || !targetRecordId) return;

    setUploadingRecordId(targetRecordId);
    setUploadSource(source);

    uploadPhoto(
      { id: targetRecordId, file },
      {
        onSettled: () => {
          setUploadingRecordId(null);
          setUploadSource(null);
          setTargetRecordId(null);
        },
      },
    );

    e.target.value = "";
  };

  const handleToggleAttendance = (record) => {
    const isArrived = record.attendance?.arrived;
    if (isArrived) {
      Modal.confirm({
        title: "Hủy điểm danh?",
        content: `Bạn có chắc muốn hủy điểm danh cho công dân ${record.citizen?.fullName || ""}?`,
        okText: "Hủy điểm danh",
        okType: "danger",
        cancelText: "Đóng",
        onOk: () => {
          updateAttendance({ id: record._id, arrived: false });
        },
      });
    } else {
      updateAttendance(
        { id: record._id, arrived: true },
        {
          onSuccess: () => {
            if (autoCallNext) {
              const nextRec = findNextCitizenToCall(record._id);
              if (nextRec) {
                speakCitizen(nextRec);
              }
            }
          },
        },
      );
    }
  };

  const handleToggleAtStation = (record) => {
    const isAtStation = !!record.attendance?.atStation;
    if (isAtStation) {
      Modal.confirm({
        title: "Hủy trạng thái đã lên trạm?",
        content: `Bạn có chắc muốn hủy trạng thái "Đã lên trạm" cho công dân ${record.citizen?.fullName || ""}?`,
        okText: "Hủy lên trạm",
        okType: "danger",
        cancelText: "Đóng",
        onOk: () => {
          updateAttendance({ id: record._id, atStation: false });
        },
      });
    } else {
      updateAttendance({ id: record._id, atStation: true });
    }
  };

  const maskCCCD = (cccd, isRevealed) => {
    if (!cccd) return "---";
    if (isRevealed || cccd.length < 12) return cccd;
    return `${cccd.slice(0, 4)}******${cccd.slice(10)}`;
  };

  const formatDateDisplay = (dateStr) => {
    if (!dateStr) return "";
    const parts = dateStr.split("-");
    if (parts.length === 3) return `${parts[2]}/${parts[1]}`;
    return dateStr;
  };

  const [isExportingHealthExam, setIsExportingHealthExam] = useState(false);

  const handleExportHealthExam = async () => {
    if (!sessionId) {
      toast.warning("Vui lòng chọn phiên khám trước khi xuất Excel");
      return;
    }
    try {
      setIsExportingHealthExam(true);
      const data = await exportHealthExamExcel({
        sessionId,
        scheduledDate: selectedDate,
        village: selectedVillage,
        status: selectedStatus,
        search,
      });

      const dateTag =
        selectedDate !== "all" ? selectedDate : "tat_ca_ngay";
      const villageTag =
        selectedVillage !== "all"
          ? selectedVillage.replace(/\s+/g, "_")
          : "toan_xa";
      const fileName = `Bao_cao_kham_so_tuyen_NVQS_${villageTag}_${dateTag}.xlsx`;

      const blob = new Blob([data], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      window.URL.revokeObjectURL(url);

      toast.success("Xuất Excel Khám sức khỏe thành công!");
    } catch (err) {
      toast.error(
        err?.response?.data?.message || "Xuất file Excel khám sức khỏe thất bại"
      );
    } finally {
      setIsExportingHealthExam(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-2 sm:px-4 lg:px-6 py-3 lg:py-4 space-y-3 pb-20">
      {/* 1. Header Bar: Session Selector & Quick Nav */}
      <div className="bg-white p-3 lg:p-4 rounded-xl shadow-sm border border-gray-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex-1 lg:max-w-md">
          <div className="text-xs text-gray-500 font-medium uppercase tracking-wider mb-1">
            Phiên khám tuyển sinh
          </div>
          <Select
            value={sessionId || undefined}
            onChange={(val) => {
              selectSession(val);
              setSelectedDate("all");
              setSelectedVillage("all");
              setPage(1);
            }}
            placeholder="Chọn phiên khám"
            className="w-full font-medium"
            loading={isSessionLoading}
            options={sessions.map((s) => ({
              value: s._id,
              label: (
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-gray-800">{s.name}</span>
                  <span className="text-xs text-gray-400 ml-2">
                    ({s.serviceType === "military" ? "QS" : "CA"} -{" "}
                    {s.phase === "preliminary" ? "Sơ tuyển" : "Chính thức"})
                  </span>
                </div>
              ),
            }))}
          />
        </div>

        <div className="flex items-center gap-1.5 justify-end flex-wrap">
          <Button
            type="primary"
            icon={<FileZipOutlined />}
            onClick={() => refExportPhotosModal.current?.open("exam")}
            className="btn-army text-xs font-semibold text-white flex items-center gap-1 shadow-sm"
          >
            Xuất ảnh khám (ZIP)
          </Button>
          <Button
            type="primary"
            icon={<HighlightOutlined />}
            onClick={() => refExportPhotosModal.current?.open("tattoo")}
            className="bg-purple-600 hover:bg-purple-700 border-purple-600 text-xs font-semibold text-white flex items-center gap-1 shadow-sm"
          >
            Xuất ảnh hình xăm
          </Button>
          <Button
            type="primary"
            icon={<FileExcelOutlined />}
            onClick={handleExportHealthExam}
            loading={isExportingHealthExam}
            className="btn-emerald text-xs font-semibold text-white flex items-center gap-1 shadow-sm"
          >
            Xuất Excel Khám sức khỏe
          </Button>
          <Button
            icon={<LinkOutlined />}
            onClick={() => {
              const url = `${window.location.origin}/self-upload`;
              if (navigator.clipboard) {
                navigator.clipboard.writeText(url);
                toast.success(`Đã sao chép link tự tải hồ sơ: ${url}`);
              } else {
                window.open(url, "_blank");
              }
            }}
            title="Sao chép link cổng tự tải ảnh cho thanh niên"
            className="text-xs font-medium text-blue-700 border-blue-300"
          >
            Link TN tự tải
          </Button>
          <Button
            icon={<ReloadOutlined spin={isFetching} />}
            onClick={() => {
              refetchRecords();
              refetchSummary();
            }}
            title="Làm mới dữ liệu"
          />
          <Link to="/admin">
            <Button icon={<SettingOutlined />} type="default">
              Quản trị
            </Button>
          </Link>
        </div>
      </div>

      {/* 2. Session Summary Stats Cards */}
      {currentSession && summary && (
        <div className="space-y-2">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="bg-gradient-to-br from-blue-50 to-blue-100/50 p-2.5 rounded-xl border border-blue-200/60 text-center">
              <div className="text-[11px] text-blue-700 font-medium">
                Tổng công dân
              </div>
              <div className="text-xl font-bold text-blue-900 mt-0.5">
                {summary.totalCitizens || 0}
              </div>
              <div className="text-[10px] text-blue-600 mt-0.5">
                {summary.totalPhotos || 0} ảnh chụp
              </div>
            </div>

            <div
              onClick={() =>
                setSelectedStatus(
                  selectedStatus === "arrived" ? "all" : "arrived",
                )
              }
              className={`cursor-pointer p-2.5 rounded-xl border text-center transition-all ${
                selectedStatus === "arrived"
                  ? "bg-green-100 border-green-500 shadow-sm"
                  : "bg-green-50/70 border-green-200/60 hover:bg-green-100/50"
              }`}
            >
              <div className="text-[11px] text-green-700 font-medium">Đã đến</div>
              <div className="text-xl font-bold text-green-800 mt-0.5">
                {summary.arrivedCount || 0}
              </div>
              <div className="text-[10px] text-green-600 mt-0.5">
                {summary.totalCitizens
                  ? Math.round(
                      (summary.arrivedCount / summary.totalCitizens) * 100,
                    )
                  : 0}
                %
              </div>
            </div>

            <div
              onClick={() =>
                setSelectedStatus(
                  selectedStatus === "at_station" ? "all" : "at_station",
                )
              }
              className={`cursor-pointer p-2.5 rounded-xl border text-center transition-all ${
                selectedStatus === "at_station"
                  ? "bg-cyan-100 border-cyan-500 shadow-sm"
                  : "bg-cyan-50/70 border-cyan-200/60 hover:bg-cyan-100/50"
              }`}
            >
              <div className="text-[11px] text-cyan-800 font-medium">
                Đã lên trạm
              </div>
              <div className="text-xl font-bold text-cyan-900 mt-0.5">
                {summary.atStationCount || 0}
              </div>
              <div className="text-[10px] text-cyan-700 mt-0.5">
                {summary.totalCitizens
                  ? Math.round(
                      (summary.atStationCount / summary.totalCitizens) * 100,
                    )
                  : 0}
                %
              </div>
            </div>

            <div
              onClick={() =>
                setSelectedStatus(
                  selectedStatus === "photographed" ? "all" : "photographed",
                )
              }
              className={`cursor-pointer p-2.5 rounded-xl border text-center transition-all ${
                selectedStatus === "photographed"
                  ? "bg-indigo-100 border-indigo-500 shadow-sm"
                  : "bg-indigo-50/70 border-indigo-200/60 hover:bg-indigo-100/50"
              }`}
            >
              <div className="text-[11px] text-indigo-700 font-medium">
                Đã chụp ảnh
              </div>
              <div className="text-xl font-bold text-indigo-800 mt-0.5">
                {summary.photographedCount || 0}
              </div>
              <div className="text-[10px] text-indigo-600 mt-0.5">
                Chưa chụp: {summary.notPhotographedCount || 0}
              </div>
            </div>
          </div>

          {/* Text-to-Speech (TTS) Auto-Call Control Bar */}
          <div className="bg-blue-50/60 p-2.5 rounded-xl border border-blue-200/80 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center text-sm shrink-0">
                <SoundOutlined />
              </div>
              <div>
                <div className="text-xs font-bold text-blue-950 leading-tight">
                  Gọi loa tự động (Text-to-Speech)
                </div>
                <div className="text-[10px] text-blue-700">
                  {autoCallNext
                    ? "Tự động gọi người tiếp theo sau khi điểm danh"
                    : "Đang tắt tự động — chỉ gọi khi bấm nút"}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <div className="flex items-center gap-1.5 bg-white px-2 py-1 rounded-lg border border-blue-200">
                <span className="text-[11px] font-medium text-gray-700">
                  Tự động:
                </span>
                <Switch
                  size="small"
                  checked={autoCallNext}
                  onChange={setAutoCallNext}
                />
              </div>

              <Button
                size="small"
                type="primary"
                icon={<SoundOutlined />}
                onClick={handleCallNextCitizen}
                className="text-xs font-semibold bg-blue-600 hover:bg-blue-700 border-blue-600"
              >
                Gọi người tiếp theo
              </Button>

              {isSpeaking && (
                <Button
                  size="small"
                  danger
                  icon={<AudioMutedOutlined />}
                  onClick={stopSpeaking}
                  className="text-xs font-semibold"
                >
                  Dừng
                </Button>
              )}

              <Button
                size="small"
                icon={<SettingOutlined />}
                onClick={() => setIsTtsSettingsOpen(true)}
                title="Cấu hình mẫu câu & giọng đọc"
                className="text-xs"
              >
                Mẫu câu
              </Button>
            </div>
          </div>

          {/* Citizen Self-Upload & Health Exam Stats Side-by-side on Laptop */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
            {/* Citizen Self-Upload Stats Strip (3s polling) */}
            <div className="bg-amber-50/50 p-2.5 rounded-xl border border-amber-200/70 space-y-1.5">
            <div className="flex items-center justify-between px-0.5">
              <span className="font-bold text-amber-950 uppercase tracking-wide flex items-center gap-1.5 text-xs">
                <IdcardOutlined className="text-amber-700" />
                Hồ sơ thanh niên tự tải lên
              </span>
              <span className="text-[10px] text-amber-700 font-medium">
                Tự động cập nhật mỗi 3s
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs">
              <div
                onClick={() =>
                  setSelectedStatus(
                    selectedStatus === "citizen_uploaded"
                      ? "all"
                      : "citizen_uploaded",
                  )
                }
                className={`cursor-pointer p-2 rounded-xl border flex items-center justify-between transition-all ${
                  selectedStatus === "citizen_uploaded"
                    ? "bg-blue-100 border-blue-500 shadow-sm"
                    : "bg-white border-blue-200 hover:bg-blue-50"
                }`}
              >
                <span className="font-semibold text-blue-900 text-[11px]">
                  Đã tải lên
                </span>
                <span className="font-bold text-sm text-blue-950 font-mono">
                  {summary.citizenUploadedCount || 0}
                </span>
              </div>

              <div
                onClick={() =>
                  setSelectedStatus(
                    selectedStatus === "citizen_unchecked"
                      ? "all"
                      : "citizen_unchecked",
                  )
                }
                className={`cursor-pointer p-2 rounded-xl border flex items-center justify-between transition-all ${
                  selectedStatus === "citizen_unchecked"
                    ? "bg-amber-200/80 border-amber-500 shadow-sm"
                    : "bg-white border-amber-300 hover:bg-amber-50"
                }`}
              >
                <span className="font-semibold text-amber-900 text-[11px] flex items-center gap-1">
                  {summary.citizenUncheckedCount > 0 && (
                    <BellOutlined className="text-amber-600" />
                  )}
                  Chờ duyệt
                </span>
                <span className="font-bold text-sm text-amber-950 font-mono">
                  {summary.citizenUncheckedCount || 0}
                </span>
              </div>

              <div
                onClick={() =>
                  setSelectedStatus(
                    selectedStatus === "citizen_checked"
                      ? "all"
                      : "citizen_checked",
                  )
                }
                className={`cursor-pointer p-2 rounded-xl border flex items-center justify-between transition-all ${
                  selectedStatus === "citizen_checked"
                    ? "bg-emerald-100 border-emerald-500 shadow-sm"
                    : "bg-white border-emerald-200 hover:bg-emerald-50"
                }`}
              >
                <span className="font-semibold text-emerald-900 text-[11px]">
                  Đã duyệt
                </span>
                <span className="font-bold text-sm text-emerald-950 font-mono">
                  {summary.citizenCheckedCount || 0}
                </span>
              </div>
            </div>
          </div>

          {/* Preliminary Health Exam Stats Strip */}
          <div className="bg-emerald-50/40 p-2.5 rounded-xl border border-emerald-100 space-y-1.5">
            <div className="flex items-center justify-between px-0.5">
              <span className="font-bold text-emerald-950 uppercase tracking-wide flex items-center gap-1.5 text-xs">
                <MedicineBoxOutlined className="text-emerald-700" />
                Sơ tuyển sức khỏe NVQS
              </span>
              <Button
                size="small"
                type="link"
                icon={<FileExcelOutlined />}
                onClick={handleExportHealthExam}
                loading={isExportingHealthExam}
                className="text-xs p-0 h-auto font-semibold text-emerald-700 hover:text-emerald-800"
              >
                Xuất Excel
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div
                onClick={() =>
                  setSelectedStatus(
                    selectedStatus === "qualified" ? "all" : "qualified",
                  )
                }
                className={`cursor-pointer p-2 rounded-xl border flex items-center justify-between transition-all ${
                  selectedStatus === "qualified"
                    ? "bg-emerald-100 border-emerald-500 shadow-sm"
                    : "bg-white border-emerald-200 hover:bg-emerald-50"
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <CheckCircleFilled className="text-emerald-600 text-sm" />
                  <span className="font-semibold text-emerald-900 text-xs">
                    Đủ ĐK sức khỏe
                  </span>
                </div>
                <span className="font-bold text-base text-emerald-950 font-mono">
                  {summary.qualifiedCount || 0}
                </span>
              </div>

              <div
                onClick={() =>
                  setSelectedStatus(
                    selectedStatus === "disqualified" ? "all" : "disqualified",
                  )
                }
                className={`cursor-pointer p-2 rounded-xl border flex items-center justify-between transition-all ${
                  selectedStatus === "disqualified"
                    ? "bg-rose-100 border-rose-500 shadow-sm"
                    : "bg-white border-rose-200 hover:bg-rose-50"
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <CloseCircleFilled className="text-rose-600 text-sm" />
                  <span className="font-semibold text-rose-900 text-xs">
                    Không đủ ĐK
                  </span>
                </div>
                <span className="font-bold text-base text-rose-950 font-mono">
                  {summary.disqualifiedCount || 0}
                </span>
              </div>
            </div>
          </div>
          </div>
        </div>
      )}

      {/* Main Content: Sticky Filter Sidebar (Left) + Citizen List (Right) on Laptop */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 lg:gap-4 items-start">
        {/* 3. Filter Chips: Priority 1 = Search, Date, Village & Status Chips */}
        <div className="lg:col-span-4 xl:col-span-3 lg:sticky lg:top-3 bg-white p-3 rounded-xl shadow-sm border border-gray-100 space-y-3">
          {/* Search input at top for fast laptop/mobile filtering */}
          <div>
            <Input
              prefix={<SearchOutlined className="text-gray-400 mr-1" />}
              placeholder="Tìm theo họ tên, CCCD, STT..."
              value={search}
              allowClear
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="rounded-lg py-1.5"
            />
          </div>

          {/* Date chips */}
          <div>
            <div className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider mb-1.5 flex items-center justify-between">
              <span>Ngày khám</span>
              {selectedDate !== "all" && (
                <Button
                  size="small"
                  type="link"
                  onClick={() => {
                    setSelectedDate("all");
                    setPage(1);
                  }}
                  className="text-xs p-0 h-auto text-blue-600 hover:text-blue-700"
                >
                  Đặt lại
                </Button>
              )}
            </div>
            <div className="flex items-center lg:flex-wrap gap-1.5 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0 scrollbar-none">
            <Button
              shape="round"
              size="small"
              type={selectedDate === "all" ? "primary" : "default"}
              onClick={() => {
                setSelectedDate("all");
                setPage(1);
              }}
              className={
                selectedDate === "all"
                  ? "btn-army text-xs font-medium"
                  : "text-xs font-medium"
              }
            >
              Tất cả
            </Button>
            {(summary?.distinctDates || []).map((dateStr) => {
              const isActive = selectedDate === dateStr;
              return (
                <Button
                  key={dateStr}
                  shape="round"
                  size="small"
                  type={isActive ? "primary" : "default"}
                  onClick={() => {
                    setSelectedDate(dateStr);
                    setPage(1);
                  }}
                  className={
                    isActive
                      ? "btn-army text-xs font-medium"
                      : "text-xs font-medium"
                  }
                >
                  {formatDateDisplay(dateStr)}
                </Button>
              );
            })}
          </div>
        </div>

        {/* Village chips */}
        <div>
          <div className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider mb-1.5 flex items-center justify-between">
            <span>Thôn / Tổ dân phố</span>
            {selectedVillage !== "all" && (
              <Button
                size="small"
                type="link"
                onClick={() => {
                  setSelectedVillage("all");
                  setPage(1);
                }}
                className="text-xs p-0 h-auto text-blue-600 hover:text-blue-700"
              >
                Đặt lại
              </Button>
            )}
          </div>
          <div className="flex items-center lg:flex-wrap gap-1.5 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0 scrollbar-none">
            <Button
              shape="round"
              size="small"
              type={selectedVillage === "all" ? "primary" : "default"}
              onClick={() => {
                setSelectedVillage("all");
                setPage(1);
              }}
              className={
                selectedVillage === "all"
                  ? "btn-army text-xs font-medium"
                  : "text-xs font-medium"
              }
            >
              Tất cả
            </Button>
            {(summary?.distinctVillages || []).map((v) => {
              const isActive = selectedVillage === v;
              return (
                <Button
                  key={v}
                  shape="round"
                  size="small"
                  type={isActive ? "primary" : "default"}
                  onClick={() => {
                    setSelectedVillage(v);
                    setPage(1);
                  }}
                  className={
                    isActive
                      ? "btn-army text-xs font-medium"
                      : "text-xs font-medium"
                  }
                >
                  {v || "Chưa rõ"}
                </Button>
              );
            })}
          </div>
        </div>

        {/* Status chips */}
        <div>
          <div className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider mb-1.5">
            Trạng thái
          </div>
          <div className="flex items-center lg:flex-wrap gap-1.5 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0 scrollbar-none">
            {[
              { id: "all", label: "Tất cả" },
              { id: "arrived", label: "Đã đến" },
              { id: "not_arrived", label: "Chưa đến" },
              { id: "at_station", label: "Đã lên trạm" },
              { id: "not_at_station", label: "Chưa lên trạm" },
              { id: "citizen_uploaded", label: "TN đã up HS" },
              { id: "citizen_unchecked", label: "Chờ duyệt HS" },
              { id: "citizen_checked", label: "Đã duyệt HS" },
              {
                id: "has_tattoo",
                label: `Có hình xăm (${summary?.tattooCount || 0})`,
              },
              { id: "no_tattoo", label: "Không hình xăm" },
              { id: "photographed", label: "Đã chụp ảnh" },
              { id: "not_photographed", label: "Chưa chụp" },
              { id: "qualified", label: "Đủ ĐK sức khỏe" },
              { id: "disqualified", label: "Không đủ ĐK" },
              { id: "not_examined_health", label: "Chưa khám SK" },
            ].map((st) => {
              const isActive = selectedStatus === st.id;
              return (
                <Button
                  key={st.id}
                  shape="round"
                  size="small"
                  type={isActive ? "primary" : "default"}
                  onClick={() => {
                    setSelectedStatus(st.id);
                    setPage(1);
                  }}
                  className={
                    isActive
                      ? "btn-amber text-xs font-medium"
                      : "text-xs font-medium"
                  }
                >
                  {st.label}
                </Button>
              );
            })}
          </div>
        </div>

        {/* Inline Photo Display Configuration (Checkboxes) */}
        <div className="pt-2 border-t border-gray-100">
          <div className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider mb-1.5 flex items-center gap-1">
            <PictureOutlined className="text-emerald-700" />
            <span>Hiển thị ảnh trực tiếp trên thẻ</span>
          </div>
          <Checkbox.Group
            value={inlinePhotoTypes}
            onChange={handleInlinePhotoTypesChange}
            className="flex flex-wrap lg:flex-col gap-y-1.5 gap-x-3"
          >
            {INLINE_PHOTO_OPTIONS.map((opt) => (
              <Checkbox key={opt.value} value={opt.value} className="!m-0">
                <span className="text-xs font-medium text-gray-700">
                  {opt.label}
                </span>
              </Checkbox>
            ))}
          </Checkbox.Group>
        </div>
      </div>

      {/* 4. Citizen List Section */}
      <div className="lg:col-span-8 xl:col-span-9 space-y-2.5">
        <div className="flex items-center justify-between px-1 text-xs text-gray-500">
          <span>
            Tìm thấy <b className="text-gray-800">{paginate.count}</b> công dân
          </span>
          <span>
            Trang {paginate.page} / {paginate.totalPages || 1}
          </span>
        </div>

        {isRecordsLoading && records.length === 0 ? (
          <div className="bg-white p-8 rounded-xl text-center shadow-sm border border-gray-100">
            <Spin size="large" />
            <div className="text-gray-400 text-sm mt-3">
              Đang tải danh sách công dân...
            </div>
          </div>
        ) : records.length === 0 ? (
          <div className="bg-white p-8 rounded-xl text-center shadow-sm border border-gray-100">
            <Empty description="Không có công dân nào phù hợp điều kiện lọc" />
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
            {records.map((record) => {
            const citizen = record.citizen || {};
            const isArrived = !!record.attendance?.arrived;
            const isAtStation = !!record.attendance?.atStation;
            const photoCount = record.activePhotos?.length || 0;
            const tattooCount = record.activeTattooPhotos?.length || 0;
            const citizenDocsCount = record.activeCitizenDocuments?.length || 0;
            const hasCitizenUpload =
              !!record.citizenUpload?.hasUploaded || citizenDocsCount > 0;
            const isCitizenChecked = !!record.citizenUpload?.checked;
            const isRevealed = !!revealedCCCDs[citizen._id];
            const primaryPhoto = record.primaryPhoto;

            return (
              <div
                key={record._id}
                className="bg-white rounded-xl p-3 shadow-sm border border-gray-100 hover:border-gray-200 transition-all flex flex-col gap-2.5"
              >
                {/* Top Row: Index Badge, Village & Date */}
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="bg-gray-100 text-gray-700 font-bold px-2 py-0.5 rounded text-[11px]">
                      STT: {citizen.idx || citizen.index || "---"}
                    </span>
                    <span className="bg-emerald-50 text-emerald-800 font-medium px-2 py-0.5 rounded text-[11px] border border-emerald-200/50">
                      Thôn: {record.village || citizen.village || "---"}
                    </span>
                  </div>
                  <span className="text-gray-400 text-[11px]">
                    Ngày: {formatDateDisplay(record.scheduledDate)}
                  </span>
                </div>

                {/* Middle Row: Name, CCCD, Thumbnail */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1">
                    <span
                      onClick={() =>
                        setSelectedDetailRecordId(record._id, "overview")
                      }
                      className="text-base sm:text-lg font-bold text-gray-900 hover:text-emerald-700 line-clamp-1 cursor-pointer"
                    >
                      {citizen.fullName || "Chưa có tên"}
                    </span>

                    <div className="text-xs sm:text-sm text-gray-500 mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                      <span>
                        Năm sinh: <b className="text-gray-800">{citizen.birthDate || "---"}</b>
                      </span>
                      <span className="font-mono text-gray-600">
                        CCCD: <b className="text-gray-800">{citizen._id}</b>
                      </span>
                    </div>

                    {/* Status Tags */}
                    <div className="flex flex-wrap items-center gap-1.5 mt-2">
                      {isArrived ? (
                        <Tag
                          color="success"
                          className="text-[11px] m-0 flex items-center gap-1"
                        >
                          <CheckCircleOutlined /> Đã đến
                          {record.attendance?.arrivedAt && (
                            <span className="text-[10px] opacity-80">
                              (
                              {new Date(
                                record.attendance.arrivedAt,
                              ).toLocaleTimeString("vi-VN", {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                              )
                            </span>
                          )}
                        </Tag>
                      ) : (
                        <Tag
                          color="default"
                          className="text-[11px] m-0 text-gray-500"
                        >
                          Chưa đến
                        </Tag>
                      )}

                      {isAtStation && (
                        <Tag
                          color="cyan"
                          className="text-[11px] m-0 flex items-center gap-1 font-semibold"
                        >
                          <EnvironmentOutlined /> Đã lên trạm
                          {record.attendance?.atStationAt && (
                            <span className="text-[10px] opacity-80">
                              (
                              {new Date(
                                record.attendance.atStationAt,
                              ).toLocaleTimeString("vi-VN", {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                              )
                            </span>
                          )}
                        </Tag>
                      )}

                      {hasCitizenUpload && (
                        isCitizenChecked ? (
                          <Tag
                            color="green"
                            className="text-[11px] m-0 flex items-center gap-1 font-semibold cursor-pointer"
                            onClick={() =>
                              setSelectedDetailRecordId(record._id, "citizen_docs")
                            }
                          >
                            <CheckCircleFilled /> Đã duyệt HS ({citizenDocsCount} ảnh)
                          </Tag>
                        ) : (
                          <Tag
                            color="orange"
                            className="text-[11px] m-0 flex items-center gap-1 font-semibold cursor-pointer"
                            onClick={() =>
                              setSelectedDetailRecordId(record._id, "citizen_docs")
                            }
                          >
                            <BellOutlined /> TN mới up ({citizenDocsCount} ảnh)
                          </Tag>
                        )
                      )}

                      {tattooCount > 0 && (
                        <Tag
                          color="purple"
                          className="text-[11px] m-0 flex items-center gap-1 font-semibold cursor-pointer"
                          onClick={() =>
                            setSelectedDetailRecordId(record._id, "tattoos")
                          }
                        >
                          <HighlightOutlined /> Hình xăm ({tattooCount} ảnh)
                        </Tag>
                      )}

                      {photoCount > 0 ? (
                        <Tag color="processing" className="text-[11px] m-0">
                          Đã chụp ({photoCount})
                        </Tag>
                      ) : (
                        <Tag color="warning" className="text-[11px] m-0">
                          Chưa chụp ảnh
                        </Tag>
                      )}

                      {record.healthExam?.isQualified === true ? (
                        <Tag
                          color="success"
                          className="text-[11px] m-0 flex items-center gap-1 font-semibold cursor-pointer"
                          onClick={() => refHealthModal.current?.open(record)}
                        >
                          <CheckCircleFilled /> Đủ ĐK sức khỏe
                        </Tag>
                      ) : record.healthExam?.isDisqualified === true ? (
                        <Tag
                          color="error"
                          className="text-[11px] m-0 flex items-center gap-1 font-semibold cursor-pointer"
                          onClick={() => refHealthModal.current?.open(record)}
                        >
                          <CloseCircleFilled /> Không đủ ĐK
                        </Tag>
                      ) : (
                        <Tag
                          color="default"
                          className="text-[11px] m-0 text-gray-500 cursor-pointer hover:border-emerald-500"
                          onClick={() => refHealthModal.current?.open(record)}
                        >
                          Chưa khám SK
                        </Tag>
                      )}
                    </div>
                  </div>

                  {/* Thumbnail with Ant Design Image Preview */}
                  <div className="w-16 h-20 bg-gray-100 rounded-lg overflow-hidden border border-gray-200 flex-shrink-0 flex items-center justify-center relative">
                    {primaryPhoto ? (
                      <Image.PreviewGroup
                        items={(record.activePhotos || [primaryPhoto]).map(
                          (p) =>
                            `${BASE_URL}v1/api/exam-records/${record._id}/photos/${p.id}`,
                        )}
                      >
                        <Image
                          src={`${BASE_URL}v1/api/exam-records/${record._id}/photos/${primaryPhoto.id}`}
                          alt={citizen.fullName || "Ảnh chính"}
                          width="100%"
                          height="100%"
                          className="!w-full !h-full !object-cover"
                          rootClassName="w-full h-full flex items-center justify-center"
                          preview={{
                            mask: (
                              <div className="text-[10px] text-white font-medium">
                                Xem
                              </div>
                            ),
                          }}
                        />
                      </Image.PreviewGroup>
                    ) : (
                      <div
                        onClick={() =>
                          setSelectedDetailRecordId(record._id, "photos")
                        }
                        className="cursor-pointer text-center text-gray-300 w-full h-full flex flex-col items-center justify-center hover:bg-gray-200/50 transition-colors"
                        title="Chưa có ảnh, bấm để xem chi tiết"
                      >
                        <CameraOutlined className="text-2xl" />
                        <div className="text-[9px] mt-0.5">Chưa có</div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Configurable Inline Photos Sections (Grid 3) */}
                {inlinePhotoTypes.includes("exam_photos") && (
                  <div className="bg-gray-50/80 p-2 rounded-lg border border-gray-100 space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-gray-500">
                      <span className="font-semibold text-gray-700 flex items-center gap-1">
                        <CameraOutlined className="text-emerald-700" /> Ảnh khám
                        sơ tuyển ({photoCount}):
                      </span>
                      {photoCount > 0 && (
                        <span
                          onClick={() =>
                            setSelectedDetailRecordId(record._id, "photos")
                          }
                          className="text-blue-600 hover:underline text-[11px] cursor-pointer"
                        >
                          Quản lý ({photoCount})
                        </span>
                      )}
                    </div>

                    {photoCount > 0 && (
                      <Image.PreviewGroup
                        items={(record.activePhotos || []).map(
                          (p) =>
                            `${BASE_URL}v1/api/exam-records/${record._id}/photos/${p.id}`,
                        )}
                      >
                        <div className="grid grid-cols-3 gap-1.5">
                          {(record.activePhotos || []).map((photo) => (
                            <div
                              key={photo.id}
                              className={`relative aspect-[3/4] rounded-md overflow-hidden border bg-black/5 ${
                                photo.isPrimary
                                  ? "border-amber-400 ring-1 ring-amber-400/50"
                                  : "border-gray-200"
                              }`}
                            >
                              <Image
                                src={`${BASE_URL}v1/api/exam-records/${record._id}/photos/${photo.id}`}
                                alt={citizen.fullName || "Ảnh khám"}
                                width="100%"
                                height="100%"
                                className="!w-full !h-full !object-cover"
                                rootClassName="w-full h-full flex items-center justify-center"
                                preview={{
                                  mask: (
                                    <div className="text-[10px] text-white font-medium">
                                      Xem
                                    </div>
                                  ),
                                }}
                              />
                              {photo.isPrimary && (
                                <div className="absolute top-1 left-1 bg-amber-500 text-white text-[9px] font-bold px-1 py-0.5 rounded flex items-center gap-0.5 pointer-events-none z-10">
                                  <StarFilled className="text-[8px]" /> Chính
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </Image.PreviewGroup>
                    )}

                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        type="primary"
                        size="small"
                        icon={<CameraOutlined />}
                        onClick={() => handleTriggerCamera(record._id)}
                        loading={
                          uploadingRecordId === record._id &&
                          uploadSource === "camera"
                        }
                        className="btn-army text-xs font-semibold"
                      >
                        Chụp ảnh máy
                      </Button>

                      <Button
                        size="small"
                        icon={<PictureOutlined />}
                        onClick={() => handleTriggerLibrary(record._id)}
                        loading={
                          uploadingRecordId === record._id &&
                          uploadSource === "library"
                        }
                        className="text-xs font-semibold text-gray-700 hover:text-emerald-700 hover:border-emerald-700"
                      >
                        Chọn từ thư viện
                      </Button>
                    </div>
                  </div>
                )}

                {inlinePhotoTypes.includes("citizen_docs") && (
                  <div className="bg-amber-50/50 p-2 rounded-lg border border-amber-200/70 space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-amber-900 flex items-center gap-1">
                        <IdcardOutlined className="text-amber-600" /> Hồ sơ TN
                        tải lên ({citizenDocsCount}):
                      </span>
                      <span
                        onClick={() =>
                          setSelectedDetailRecordId(record._id, "citizen_docs")
                        }
                        className="text-blue-600 hover:underline text-[11px] cursor-pointer"
                      >
                        Xem / Duyệt
                      </span>
                    </div>

                    {citizenDocsCount === 0 ? (
                      <div className="text-[11px] text-gray-400 text-center py-2 bg-white/60 rounded border border-dashed border-amber-200">
                        Chưa có ảnh hồ sơ thanh niên tải lên
                      </div>
                    ) : (
                      <Image.PreviewGroup
                        items={(record.activeCitizenDocuments || []).map(
                          (d) =>
                            `${BASE_URL}v1/api/exam-records/${record._id}/citizen-documents/${d.id}`,
                        )}
                      >
                        <div className="grid grid-cols-3 gap-1.5">
                          {(record.activeCitizenDocuments || []).map((doc) => {
                            const docLabel =
                              doc.category === "degree_other"
                                ? doc.customLabel || "Bằng khác"
                                : CATEGORY_LABELS[doc.category] || doc.category;
                            return (
                              <div
                                key={doc.id}
                                className={`relative rounded-md overflow-hidden border bg-white flex flex-col ${
                                  doc.isPrimary
                                    ? "border-amber-400 ring-1 ring-amber-400/50"
                                    : "border-gray-200"
                                }`}
                              >
                                <div className="aspect-[4/3] w-full bg-gray-100 overflow-hidden flex items-center justify-center relative">
                                  <Image
                                    src={`${BASE_URL}v1/api/exam-records/${record._id}/citizen-documents/${doc.id}`}
                                    alt={docLabel}
                                    width="100%"
                                    height="100%"
                                    className="!w-full !h-full !object-cover"
                                    rootClassName="w-full h-full flex items-center justify-center"
                                    preview={{
                                      mask: (
                                        <div className="text-[10px] text-white font-medium">
                                          Xem
                                        </div>
                                      ),
                                    }}
                                  />
                                  {doc.isPrimary && (
                                    <div className="absolute top-0.5 left-0.5 bg-amber-500 text-white text-[8px] font-bold px-1 rounded pointer-events-none z-10">
                                      Chính
                                    </div>
                                  )}
                                </div>
                                <div
                                  className="px-1 py-0.5 text-[9px] text-gray-700 font-medium truncate bg-white border-t border-gray-100 text-center"
                                  title={docLabel}
                                >
                                  {docLabel}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </Image.PreviewGroup>
                    )}
                  </div>
                )}

                {inlinePhotoTypes.includes("tattoo_photos") && (
                  <div className="bg-purple-50/50 p-2 rounded-lg border border-purple-200/70 space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-purple-900 flex items-center gap-1">
                        <HighlightOutlined className="text-purple-600" /> Ảnh
                        hình xăm ({tattooCount}):
                      </span>
                      <span
                        onClick={() =>
                          setSelectedDetailRecordId(record._id, "tattoos")
                        }
                        className="text-purple-700 hover:underline text-[11px] cursor-pointer font-medium"
                      >
                        Thêm / Quản lý
                      </span>
                    </div>

                    {tattooCount === 0 ? (
                      <div className="text-[11px] text-gray-400 text-center py-2 bg-white/60 rounded border border-dashed border-purple-200">
                        Chưa có ảnh hình xăm
                      </div>
                    ) : (
                      <Image.PreviewGroup
                        items={(record.activeTattooPhotos || []).map(
                          (t) =>
                            `${BASE_URL}v1/api/exam-records/${record._id}/tattoo-photos/${t.id}`,
                        )}
                      >
                        <div className="grid grid-cols-3 gap-1.5">
                          {(record.activeTattooPhotos || []).map((tp) => (
                            <div
                              key={tp.id}
                              className="relative rounded-md overflow-hidden border border-purple-200 bg-white flex flex-col"
                            >
                              <div className="aspect-[4/3] w-full bg-gray-100 overflow-hidden flex items-center justify-center">
                                <Image
                                  src={`${BASE_URL}v1/api/exam-records/${record._id}/tattoo-photos/${tp.id}`}
                                  alt={tp.label || "Hình xăm"}
                                  width="100%"
                                  height="100%"
                                  className="!w-full !h-full !object-cover"
                                  rootClassName="w-full h-full flex items-center justify-center"
                                  preview={{
                                    mask: (
                                      <div className="text-[10px] text-white font-medium">
                                        Xem
                                      </div>
                                    ),
                                  }}
                                />
                              </div>
                              <div className="px-1 py-0.5 text-[9px] text-purple-900 font-medium truncate bg-white border-t border-purple-100 text-center">
                                {tp.label || `Hình xăm ${tp.slotIndex || 1}`}
                              </div>
                            </div>
                          ))}
                        </div>
                      </Image.PreviewGroup>
                    )}
                  </div>
                )}

                {/* Bottom Row: Quick Action Buttons for Attendance, Station, Health & Detail */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-gray-100">
                  <Button
                    type={isArrived ? "default" : "primary"}
                    size="middle"
                    icon={<CheckCircleOutlined />}
                    onClick={() => handleToggleAttendance(record)}
                    loading={isUpdatingAttendance}
                    className={
                      isArrived
                        ? "text-red-600 border-red-300 hover:bg-red-50 text-xs font-semibold flex-1"
                        : "btn-emerald text-xs font-semibold flex-1"
                    }
                  >
                    {isArrived ? "Hủy đến" : "Điểm danh"}
                  </Button>

                  <Button
                    type={isAtStation ? "default" : "primary"}
                    size="middle"
                    icon={<EnvironmentOutlined />}
                    onClick={() => handleToggleAtStation(record)}
                    loading={isUpdatingAttendance}
                    className={
                      isAtStation
                        ? "text-cyan-800 bg-cyan-50 border-cyan-400 hover:bg-cyan-100 text-xs font-semibold flex-1"
                        : "text-xs font-semibold bg-cyan-600 hover:bg-cyan-700 border-cyan-600 text-white flex-1"
                    }
                  >
                    {isAtStation ? "Đã lên trạm ✓" : "Lên trạm"}
                  </Button>

                  <Button
                    size="middle"
                    icon={<SoundOutlined />}
                    onClick={() => speakCitizen(record)}
                    className="text-xs font-semibold text-blue-700 border-blue-300 hover:bg-blue-50"
                    title="Đọc loa gọi thanh niên này"
                  >
                    Gọi tên
                  </Button>

                  <Button
                    size="middle"
                    icon={<MedicineBoxOutlined />}
                    onClick={() => refHealthModal.current?.open(record)}
                    className="text-xs font-semibold text-emerald-800 border-emerald-300 hover:bg-emerald-50"
                  >
                    Khám SK
                  </Button>

                  <Button
                    size="middle"
                    icon={<FileTextOutlined />}
                    onClick={() => setSelectedDetailRecordId(record._id)}
                    className="text-xs font-medium text-gray-700"
                  >
                    Chi tiết
                  </Button>
                </div>
              </div>
            );
          })}
          </div>
        )}

        {/* Pagination */}
        {paginate.count > 0 && (
          <div className="flex justify-center pt-2">
            <Pagination
              current={page}
              pageSize={perPage}
              total={paginate.count}
              onChange={(p, size) => {
                setPage(p);
                if (size && size !== perPage) {
                  setPerPage(size);
                }
              }}
              showSizeChanger
              pageSizeOptions={["20", "40", "60"]}
              size="small"
            />
          </div>
        )}
      </div>
      </div>

      {/* Hidden file inputs for direct camera & photo library upload */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => handleFileInputChange(e, "camera")}
      />
      <input
        ref={libraryInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => handleFileInputChange(e, "library")}
      />

      {/* Citizen Detail Popup Modal */}
      <CitizenDetailModal
        ref={refDetailModal}
        recordId={selectedDetailRecordId}
        onClose={() => setSelectedDetailRecordId(null)}
      />

      {/* Health Exam Popup Modal */}
      <HealthExamModal ref={refHealthModal} />

      {/* Export Photos ZIP Modal */}
      <ExportPhotosModal
        ref={refExportPhotosModal}
        sessionId={sessionId}
        currentSession={currentSession}
        selectedDate={selectedDate}
        selectedVillage={selectedVillage}
      />

      {/* TTS Settings Modal */}
      <Modal
        open={isTtsSettingsOpen}
        onCancel={() => setIsTtsSettingsOpen(false)}
        footer={null}
        centered
        width={460}
        title={
          <div className="flex items-center gap-2 text-gray-900">
            <SoundOutlined className="text-blue-600" />
            <span>Cấu hình gọi loa (Text-to-Speech)</span>
          </div>
        }
      >
        <div className="space-y-3.5 pt-2">
          <div className="flex items-center justify-between bg-gray-50 p-2.5 rounded-lg border border-gray-200">
            <span className="text-xs font-semibold text-gray-800">
              Tự động gọi người tiếp theo sau khi điểm danh
            </span>
            <Switch checked={autoCallNext} onChange={setAutoCallNext} />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-gray-800">
                Mẫu câu gọi loa:
              </label>
              <Button
                type="link"
                size="small"
                onClick={() => setTtsTemplate(DEFAULT_TTS_TEMPLATE)}
                className="text-[11px] p-0 h-auto"
              >
                Khôi phục mặc định
              </Button>
            </div>
            <Input.TextArea
              rows={2}
              value={ttsTemplate}
              onChange={(e) => setTtsTemplate(e.target.value)}
              placeholder={DEFAULT_TTS_TEMPLATE}
              className="rounded-lg text-xs"
            />
            <div className="text-[11px] text-gray-500">
              Biến hỗ trợ:{" "}
              <code className="bg-gray-100 px-1 rounded">{"{fullName}"}</code>,{" "}
              <code className="bg-gray-100 px-1 rounded">{"{village}"}</code>,{" "}
              <code className="bg-gray-100 px-1 rounded">{"{stt}"}</code>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-gray-800">Tốc độ đọc:</span>
              <span className="font-mono text-blue-700 font-bold">
                {ttsRate.toFixed(1)}x
              </span>
            </div>
            <Slider
              min={0.6}
              max={1.5}
              step={0.1}
              value={ttsRate}
              onChange={setTtsRate}
            />
          </div>

          {ttsVoices.length > 0 && (
            <div className="space-y-1">
              <label className="text-xs font-semibold text-gray-800">
                Giọng đọc (ưu tiên Tiếng Việt):
              </label>
              <Select
                className="w-full"
                size="small"
                value={ttsVoiceURI || ""}
                onChange={setTtsVoiceURI}
                options={[
                  { value: "", label: "Tự động chọn giọng Tiếng Việt (vi-VN)" },
                  ...ttsVoices.map((v) => ({
                    value: v.voiceURI,
                    label: `${v.name} (${v.lang})`,
                  })),
                ]}
              />
            </div>
          )}

          <div className="flex items-center justify-between pt-2 border-t border-gray-100">
            <Button
              icon={<SoundOutlined />}
              onClick={() =>
                speakText(
                  (ttsTemplate || DEFAULT_TTS_TEMPLATE)
                    .replace(/\{fullName\}/g, "Nguyễn Văn A")
                    .replace(/\{village\}/g, "Phú Yên")
                    .replace(/\{stt\}/g, "12"),
                )
              }
              className="text-xs font-semibold text-blue-700 border-blue-300"
            >
              Đọc thử
            </Button>
            <Button
              type="primary"
              onClick={() => setIsTtsSettingsOpen(false)}
              className="btn-army text-xs font-semibold"
            >
              Đóng
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default ExamRecordsHomePage;
