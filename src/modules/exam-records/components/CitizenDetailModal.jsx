import React, { useState, useEffect, useRef, useImperativeHandle } from "react";
import {
  Button,
  Tag,
  Spin,
  Modal,
  Input,
  Timeline,
  Image,
  Empty,
  Popconfirm,
  Tabs,
  Badge,
} from "antd";
import {
  CheckCircleOutlined,
  CameraOutlined,
  PictureOutlined,
  StarOutlined,
  StarFilled,
  DeleteOutlined,
  SaveOutlined,
  HistoryOutlined,
  MedicineBoxOutlined,
  CheckCircleFilled,
  CloseCircleFilled,
  EditOutlined,
  EnvironmentOutlined,
  IdcardOutlined,
  ClockCircleOutlined,
  SoundOutlined,
  PlusOutlined,
  HighlightOutlined,
  UserOutlined,
} from "@ant-design/icons";
import useShowExamRecord from "../hooks/query/useShowExamRecord";
import useUpdateAttendance from "../hooks/mutate/useUpdateAttendance";
import useUpdateCitizenUploadCheck from "../hooks/mutate/useUpdateCitizenUploadCheck";
import useSetPrimaryCitizenDocument from "../hooks/mutate/useSetPrimaryCitizenDocument";
import useUploadTattooPhoto from "../hooks/mutate/useUploadTattooPhoto";
import useDeleteTattooPhoto from "../hooks/mutate/useDeleteTattooPhoto";
import useTtsCaller from "../hooks/useTtsCaller";
import useUpdateNote from "../hooks/mutate/useUpdateNote";
import useUploadPhoto from "../hooks/mutate/useUploadPhoto";
import useSetPrimaryPhoto from "../hooks/mutate/useSetPrimaryPhoto";
import useDeletePhoto from "../hooks/mutate/useDeletePhoto";
import useGetAuditLog from "@modules/audit-logs/hooks/query/useGetAuditLog";
import HealthExamModal from "./HealthExamModal";
import { CATEGORY_LABELS } from "../constants/documentCategories";
import { BASE_URL } from "@config/axios";

const { TextArea } = Input;

export const CitizenDetailModal = ({ recordId, onClose }, ref) => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("overview");

  useImperativeHandle(ref, () => ({
    open: (defaultTab = "overview") => {
      setActiveTab(typeof defaultTab === "string" ? defaultTab : "overview");
      setIsOpen(true);
    },
    close: () => {
      setIsOpen(false);
      onClose?.();
    },
  }));

  const handleClose = () => {
    setIsOpen(false);
    onClose?.();
  };

  // 1. Fetch Exam Record with 3s polling while open
  const { data: record, isLoading: isRecordLoading } = useShowExamRecord(
    recordId,
    {
      enabled: !!recordId && isOpen,
      refetchInterval: isOpen ? 3000 : false,
    },
  );

  // 2. Fetch Audit Logs for this record
  const { data: auditData, isLoading: isAuditLoading } = useGetAuditLog(
    { entityId: recordId, perPage: 30 },
    { enabled: !!recordId && isOpen },
  );

  const auditLogs = auditData?.data || [];

  // Mutations
  const { mutate: updateAttendance, isLoading: isUpdatingAttendance } =
    useUpdateAttendance();
  const { mutate: updateCitizenUploadCheck, isLoading: isUpdatingCitizenCheck } =
    useUpdateCitizenUploadCheck();
  const { mutate: setPrimaryCitizenDoc, isLoading: isSettingPrimaryCitizenDoc } =
    useSetPrimaryCitizenDocument();
  const { mutate: uploadTattooPhoto, isLoading: isUploadingTattoo } =
    useUploadTattooPhoto();
  const { mutate: deleteTattooPhoto, isLoading: isDeletingTattoo } =
    useDeleteTattooPhoto();
  const { speakCitizen } = useTtsCaller();
  const { mutate: updateNote, isLoading: isSavingNote } = useUpdateNote();
  const { mutate: uploadPhoto, isLoading: isUploadingPhoto } = useUploadPhoto();
  const { mutate: setPrimaryPhoto, isLoading: isSettingPrimary } =
    useSetPrimaryPhoto();
  const { mutate: deletePhoto, isLoading: isDeletingPhoto } = useDeletePhoto();

  // Local state for examination note
  const [noteDraft, setNoteDraft] = useState("");
  const [isNoteEdited, setIsNoteEdited] = useState(false);

  useEffect(() => {
    if (record && !isNoteEdited) {
      setNoteDraft(record.note || "");
    }
  }, [record?.note, isNoteEdited]);

  useEffect(() => {
    setIsNoteEdited(false);
  }, [recordId, isOpen]);

  // Hidden inputs & state
  const cameraInputRef = useRef(null);
  const libraryInputRef = useRef(null);
  const tattooCameraInputRef = useRef(null);
  const tattooLibraryInputRef = useRef(null);
  const refHealthModal = useRef(null);
  const [uploadSource, setUploadSource] = useState(null);
  const [tattooSlotCount, setTattooSlotCount] = useState(3);
  const [activeTattooTarget, setActiveTattooTarget] = useState(null);
  const [uploadingTattooSlot, setUploadingTattooSlot] = useState(null);
  const [uploadingTattooSource, setUploadingTattooSource] = useState(null);

  const citizen = record?.citizen || {};
  const session = record?.sessionId || {};
  const isArrived = !!record?.attendance?.arrived;
  const isAtStation = !!record?.attendance?.atStation;
  const activePhotos = record?.activePhotos || [];
  const activeTattooPhotos = record?.activeTattooPhotos || [];
  const activeCitizenDocs = record?.activeCitizenDocuments || [];
  const isCitizenChecked = !!record?.citizenUpload?.checked;
  const hasCitizenUpload =
    !!record?.citizenUpload?.hasUploaded ||
    activeCitizenDocs.length > 0 ||
    !!record?.citizenNote;

  useEffect(() => {
    const maxSlot = activeTattooPhotos.reduce(
      (max, p) => Math.max(max, Number(p.slotIndex) || 1),
      3,
    );
    setTattooSlotCount((prev) => Math.max(prev, maxSlot));
  }, [activeTattooPhotos.length, recordId]);

  useEffect(() => {
    setTattooSlotCount(3);
  }, [recordId]);

  const tattooPhotosBySlot = React.useMemo(() => {
    const map = {};
    for (const p of activeTattooPhotos) {
      const idx = Number(p.slotIndex) || 1;
      if (!map[idx]) map[idx] = [];
      map[idx].push(p);
    }
    return map;
  }, [activeTattooPhotos]);

  const groupedCitizenDocs = React.useMemo(() => {
    const groups = {};
    for (const doc of activeCitizenDocs) {
      const key = doc.slotKey || doc.category;
      if (!groups[key]) {
        const label =
          doc.category === "degree_other"
            ? doc.customLabel
              ? `Bằng khác: ${doc.customLabel}`
              : `Bằng khác (${key.replace("degree_other_", "")})`
            : CATEGORY_LABELS[doc.category] || doc.category;
        groups[key] = { slotKey: key, label, photos: [] };
      }
      groups[key].photos.push(doc);
    }
    return Object.values(groups);
  }, [activeCitizenDocs]);

  const handleTriggerTattooUpload = (slotIndex, source) => {
    setActiveTattooTarget({ slotIndex, source });
    const inputEl =
      source === "camera"
        ? tattooCameraInputRef.current
        : tattooLibraryInputRef.current;
    if (inputEl) {
      inputEl.value = "";
      inputEl.click();
    }
  };

  const handleTattooFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file || !record || !activeTattooTarget) return;

    const { slotIndex, source } = activeTattooTarget;
    setUploadingTattooSlot(slotIndex);
    setUploadingTattooSource(source);

    uploadTattooPhoto(
      {
        id: record._id,
        file,
        slotIndex,
        label: `Hình xăm ${slotIndex}`,
      },
      {
        onSettled: () => {
          setUploadingTattooSlot(null);
          setUploadingTattooSource(null);
          setActiveTattooTarget(null);
        },
      },
    );
    e.target.value = "";
  };

  const handleToggleAttendance = () => {
    if (!record) return;
    if (isArrived) {
      Modal.confirm({
        title: "Hủy điểm danh?",
        content: `Xác nhận hủy điểm danh cho công dân ${citizen.fullName || ""}?`,
        okText: "Hủy điểm danh",
        okType: "danger",
        cancelText: "Đóng",
        onOk: () => {
          updateAttendance({ id: record._id, arrived: false });
        },
      });
    } else {
      updateAttendance({ id: record._id, arrived: true });
    }
  };

  const handleToggleAtStation = () => {
    if (!record) return;
    if (isAtStation) {
      Modal.confirm({
        title: "Hủy trạng thái đã lên trạm?",
        content: `Xác nhận hủy trạng thái "Đã lên trạm" cho công dân ${citizen.fullName || ""}?`,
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

  const handleSaveNote = () => {
    if (!record) return;
    updateNote(
      { id: record._id, note: noteDraft },
      {
        onSuccess: () => {
          setIsNoteEdited(false);
        },
      },
    );
  };

  const handleFileInputChange = (e, source) => {
    const file = e.target.files?.[0];
    if (!file || !record) return;

    setUploadSource(source);
    uploadPhoto(
      { id: record._id, file },
      {
        onSettled: () => {
          setUploadSource(null);
        },
      },
    );

    e.target.value = "";
  };

  const translateAuditAction = (action) => {
    const map = {
      "attendance.check_in": "Điểm danh đến",
      "attendance.undo": "Hủy điểm danh",
      "attendance.at_station": "Xác nhận đã lên trạm",
      "attendance.at_station_undo": "Hủy trạng thái lên trạm",
      "photo.upload": "Tải ảnh lên",
      "photo.delete": "Xóa ảnh vào thùng rác",
      "photo.restore": "Khôi phục ảnh",
      "photo.set_primary": "Đặt làm ảnh chính",
      "record.note_update": "Cập nhật ghi chú",
      "citizen.import": "Nhập dữ liệu công dân",
      "health_exam.update": "Cập nhật kết quả khám sức khỏe",
      "citizen_doc.upload": "Thanh niên tự tải ảnh hồ sơ",
      "citizen_doc.set_primary": "Chọn ảnh chính hồ sơ thanh niên",
      "citizen_doc.note_update": "Thanh niên cập nhật ghi chú",
      "citizen_doc.check": "Cán bộ kiểm tra hồ sơ thanh niên",
      "tattoo_photo.upload": "Tải ảnh hình xăm",
      "tattoo_photo.delete": "Xóa ảnh hình xăm",
    };
    return map[action] || action;
  };

  const tabItems = [
    {
      key: "overview",
      label: (
        <span className="flex items-center gap-1.5 text-xs sm:text-sm font-medium">
          <UserOutlined />
          <span>Thông tin & Điểm danh</span>
        </span>
      ),
      children: (
        <div className="space-y-3 pt-1">
          {/* Citizen Details Grid */}
          <div className="bg-gray-50/80 p-3.5 rounded-xl border border-gray-100">
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-xs">
              <div>
                <span className="text-gray-400">Số CCCD:</span>
                <div className="font-mono font-bold text-gray-900 text-sm mt-0.5">
                  {citizen._id || "---"}
                </div>
              </div>

              <div>
                <span className="text-gray-400">Năm sinh:</span>
                <div className="font-semibold text-gray-800 mt-0.5">
                  {citizen.birthDate || "---"}
                </div>
              </div>

              <div>
                <span className="text-gray-400">Thôn / Ngày khám:</span>
                <div className="font-semibold text-emerald-800 mt-0.5">
                  {record?.village || citizen.village || "---"} •{" "}
                  <span className="text-blue-700">
                    {record?.scheduledDate || "---"}
                  </span>
                </div>
              </div>

              <div className="col-span-2 md:col-span-3">
                <span className="text-gray-400">Địa chỉ:</span>
                <div className="font-medium text-gray-800 mt-0.5">
                  {citizen.address || "---"}
                </div>
              </div>

              {citizen.carrer && (
                <div>
                  <span className="text-gray-400">Nghề nghiệp:</span>
                  <div className="font-medium text-gray-800 mt-0.5">
                    {citizen.carrer}
                  </div>
                </div>
              )}

              {citizen.workplace && (
                <div>
                  <span className="text-gray-400">Nơi làm việc:</span>
                  <div className="font-medium text-gray-800 mt-0.5">
                    {citizen.workplace}
                  </div>
                </div>
              )}

              {citizen.father && (
                <div>
                  <span className="text-gray-400">Thông tin cha:</span>
                  <div className="font-medium text-gray-800 mt-0.5">
                    {citizen.father}
                  </div>
                </div>
              )}

              {citizen.mother && (
                <div>
                  <span className="text-gray-400">Thông tin mẹ:</span>
                  <div className="font-medium text-gray-800 mt-0.5">
                    {citizen.mother}
                  </div>
                </div>
              )}

              {citizen.originalNote && (
                <div className="col-span-2 md:col-span-3 bg-amber-50/80 p-2.5 rounded-lg border border-amber-200/60">
                  <span className="text-[11px] font-semibold text-amber-800">
                    Ghi chú ban đầu từ file import:
                  </span>
                  <div className="text-amber-900 mt-0.5 whitespace-pre-wrap text-xs">
                    {citizen.originalNote}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Attendance & Note Side-by-side on Laptop */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Attendance Card */}
            <div className="bg-white p-3.5 rounded-xl border border-gray-200/80 shadow-sm space-y-2.5">
              <div className="flex items-center justify-between flex-wrap gap-1.5">
                <span className="font-bold text-gray-800 text-xs uppercase tracking-wide">
                  Trạng thái điểm danh
                </span>
                <div className="flex items-center gap-1">
                  <Tag
                    color={isArrived ? "success" : "default"}
                    className="text-[11px] rounded-full font-semibold m-0"
                  >
                    {isArrived ? "ĐÃ ĐẾN" : "CHƯA ĐẾN"}
                  </Tag>
                  <Tag
                    color={isAtStation ? "cyan" : "default"}
                    className="text-[11px] rounded-full font-semibold m-0"
                  >
                    {isAtStation ? "ĐÃ LÊN TRẠM" : "CHƯA LÊN TRẠM"}
                  </Tag>
                </div>
              </div>

              {isArrived && record?.attendance?.arrivedAt && (
                <div className="bg-emerald-50 p-2 rounded-lg border border-emerald-200/60 text-xs text-emerald-900 space-y-0.5">
                  <div>
                    Thời gian đến:{" "}
                    <b>
                      {new Date(record.attendance.arrivedAt).toLocaleString(
                        "vi-VN",
                      )}
                    </b>
                  </div>
                  {record.attendance?.arrivedBy && (
                    <div>
                      Cán bộ xác nhận: <b>{record.attendance.arrivedBy}</b>
                    </div>
                  )}
                </div>
              )}

              {isAtStation && record?.attendance?.atStationAt && (
                <div className="bg-cyan-50 p-2 rounded-lg border border-cyan-200/60 text-xs text-cyan-900 space-y-0.5">
                  <div>
                    Thời gian lên trạm:{" "}
                    <b>
                      {new Date(record.attendance.atStationAt).toLocaleString(
                        "vi-VN",
                      )}
                    </b>
                  </div>
                  {record.attendance?.atStationBy && (
                    <div>
                      Cán bộ xác nhận: <b>{record.attendance.atStationBy}</b>
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                <Button
                  type={isArrived ? "default" : "primary"}
                  size="middle"
                  block
                  icon={<CheckCircleOutlined />}
                  onClick={handleToggleAttendance}
                  loading={isUpdatingAttendance}
                  className={
                    isArrived
                      ? "text-red-600 border-red-300 hover:bg-red-50 font-semibold text-xs"
                      : "btn-emerald font-semibold text-xs text-white"
                  }
                >
                  {isArrived ? "Hủy đã đến" : "Điểm danh đến"}
                </Button>

                <Button
                  type={isAtStation ? "default" : "primary"}
                  size="middle"
                  block
                  icon={<EnvironmentOutlined />}
                  onClick={handleToggleAtStation}
                  loading={isUpdatingAttendance}
                  className={
                    isAtStation
                      ? "text-cyan-800 bg-cyan-50 border-cyan-400 hover:bg-cyan-100 font-semibold text-xs"
                      : "bg-cyan-600 hover:bg-cyan-700 border-cyan-600 text-white font-semibold text-xs"
                  }
                >
                  {isAtStation ? "Hủy lên trạm" : "Đã lên trạm"}
                </Button>
              </div>
            </div>

            {/* Examination Notes Card */}
            <div className="bg-white p-3.5 rounded-xl border border-gray-200/80 shadow-sm space-y-2 flex flex-col justify-between">
              <div className="space-y-2">
                <span className="font-bold text-gray-800 text-xs uppercase tracking-wide block">
                  Ghi chú khám tuyển (Cán bộ)
                </span>
                <TextArea
                  rows={4}
                  value={noteDraft}
                  onChange={(e) => {
                    setNoteDraft(e.target.value);
                    setIsNoteEdited(true);
                  }}
                  placeholder="Nhập ghi chú trong quá trình khám..."
                  className="rounded-lg text-xs"
                />
              </div>

              <div className="flex justify-end pt-1">
                <Button
                  type="primary"
                  size="small"
                  icon={<SaveOutlined />}
                  onClick={handleSaveNote}
                  loading={isSavingNote}
                  className="btn-army text-xs font-semibold"
                >
                  Lưu ghi chú
                </Button>
              </div>
            </div>
          </div>
        </div>
      ),
    },
    {
      key: "photos",
      label: (
        <span className="flex items-center gap-1.5 text-xs sm:text-sm font-medium">
          <CameraOutlined />
          <span>Ảnh khám ({activePhotos.length})</span>
        </span>
      ),
      children: (
        <div className="space-y-3 pt-1">
          <div className="flex items-center justify-between flex-wrap gap-2 bg-gray-50 p-2.5 rounded-xl border border-gray-200/70">
            <span className="text-xs text-gray-600 font-medium">
              Tổng cộng: <b>{activePhotos.length}</b> ảnh chân dung khám tuyển
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="primary"
                size="small"
                icon={<CameraOutlined />}
                onClick={() => cameraInputRef.current?.click()}
                loading={isUploadingPhoto && uploadSource === "camera"}
                className="btn-army font-semibold text-xs"
              >
                Chụp ảnh máy
              </Button>
              <Button
                size="small"
                icon={<PictureOutlined />}
                onClick={() => libraryInputRef.current?.click()}
                loading={isUploadingPhoto && uploadSource === "library"}
                className="font-semibold text-xs text-gray-700 hover:text-emerald-700 hover:border-emerald-700"
              >
                Chọn từ thư viện
              </Button>
            </div>
          </div>

          {activePhotos.length === 0 ? (
            <div className="border border-dashed border-gray-200 rounded-xl p-8 text-center bg-gray-50/50">
              <CameraOutlined className="text-3xl text-gray-300 mb-2" />
              <div className="text-xs text-gray-500">
                Chưa có ảnh chụp cho công dân này
              </div>
            </div>
          ) : (
            <Image.PreviewGroup
              items={activePhotos.map(
                (p) => `${BASE_URL}v1/api/exam-records/${record._id}/photos/${p.id}`,
              )}
            >
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
                {activePhotos.map((photo) => {
                  const photoUrl = `${BASE_URL}v1/api/exam-records/${record._id}/photos/${photo.id}`;
                  const isPrimary = !!photo.isPrimary;

                  return (
                    <div
                      key={photo.id}
                      className={`relative rounded-lg overflow-hidden border bg-gray-50 flex flex-col ${
                        isPrimary
                          ? "border-amber-400 ring-2 ring-amber-400/30"
                          : "border-gray-200"
                      }`}
                    >
                      <div className="relative aspect-[3/4] w-full bg-black/10 overflow-hidden flex items-center justify-center">
                        <Image
                          src={photoUrl}
                          alt="Ảnh công dân"
                          width="100%"
                          height="100%"
                          className="!w-full !h-full !object-cover"
                          rootClassName="w-full h-full flex items-center justify-center"
                        />
                        {isPrimary && (
                          <div className="absolute top-1 left-1 bg-amber-500 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full flex items-center gap-0.5 shadow-sm pointer-events-none z-10">
                            <StarFilled className="text-[9px]" /> Chính
                          </div>
                        )}
                      </div>

                      <div className="p-1.5 bg-white border-t border-gray-100 flex items-center justify-between text-[11px]">
                        {!isPrimary ? (
                          <button
                            type="button"
                            onClick={() =>
                              setPrimaryPhoto({
                                id: record._id,
                                photoId: photo.id,
                              })
                            }
                            disabled={isSettingPrimary}
                            className="text-[11px] text-gray-600 hover:text-amber-600 flex items-center gap-0.5 cursor-pointer bg-transparent border-0 p-0"
                          >
                            <StarOutlined /> Chính
                          </button>
                        ) : (
                          <span className="text-[11px] text-amber-600 font-semibold">
                            Ảnh chính
                          </span>
                        )}

                        <Popconfirm
                          title="Chuyển ảnh vào thùng rác?"
                          description="Ảnh có thể khôi phục từ trang Quản trị."
                          okText="Xóa ảnh"
                          cancelText="Hủy"
                          okType="danger"
                          onConfirm={() =>
                            deletePhoto({
                              id: record._id,
                              photoId: photo.id,
                            })
                          }
                        >
                          <button
                            type="button"
                            disabled={isDeletingPhoto}
                            className="icon-btn-clean text-gray-400 hover:text-red-600 p-0.5 bg-transparent border-0 cursor-pointer"
                            title="Xóa vào thùng rác"
                          >
                            <DeleteOutlined />
                          </button>
                        </Popconfirm>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Image.PreviewGroup>
          )}
        </div>
      ),
    },
    {
      key: "citizen_docs",
      label: (
        <span className="flex items-center gap-1.5 text-xs sm:text-sm font-medium">
          <IdcardOutlined />
          <span>Hồ sơ TN ({activeCitizenDocs.length})</span>
          {hasCitizenUpload && !isCitizenChecked && (
            <Badge status="warning" />
          )}
        </span>
      ),
      children: (
        <div className="space-y-3 pt-1">
          {/* Status & Check Action Bar */}
          <div className="flex items-center justify-between flex-wrap gap-2 bg-amber-50/60 p-3 rounded-xl border border-amber-200/80">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                {hasCitizenUpload ? (
                  isCitizenChecked ? (
                    <Tag
                      color="success"
                      className="text-xs px-2.5 py-0.5 rounded-full font-semibold m-0 flex items-center gap-1"
                    >
                      <CheckCircleFilled /> ĐÃ KIỂM TRA
                    </Tag>
                  ) : (
                    <Tag
                      color="orange"
                      className="text-xs px-2.5 py-0.5 rounded-full font-semibold m-0 flex items-center gap-1"
                    >
                      <ClockCircleOutlined /> CHỜ KIỂM TRA
                    </Tag>
                  )
                ) : (
                  <Tag color="default" className="text-xs m-0 text-gray-500">
                    Chưa tải lên
                  </Tag>
                )}
                {record?.citizenUpload?.lastUploadedAt && (
                  <span className="text-[11px] text-gray-600">
                    Cập nhật:{" "}
                    <b>
                      {new Date(
                        record.citizenUpload.lastUploadedAt,
                      ).toLocaleString("vi-VN")}
                    </b>
                  </span>
                )}
              </div>
              {isCitizenChecked && record?.citizenUpload?.checkedBy && (
                <div className="text-[11px] text-emerald-700">
                  Đã duyệt bởi: <b>{record.citizenUpload.checkedBy}</b>
                </div>
              )}
            </div>

            {hasCitizenUpload && (
              <Button
                type={isCitizenChecked ? "default" : "primary"}
                size="small"
                icon={<CheckCircleOutlined />}
                loading={isUpdatingCitizenCheck}
                onClick={() =>
                  updateCitizenUploadCheck({
                    id: record._id,
                    checked: !isCitizenChecked,
                  })
                }
                className={
                  isCitizenChecked
                    ? "text-amber-700 border-amber-300 hover:bg-amber-50 font-semibold text-xs"
                    : "btn-emerald font-semibold text-xs text-white"
                }
              >
                {isCitizenChecked
                  ? "Bỏ đánh dấu đã kiểm tra"
                  : "Xác nhận đã kiểm tra"}
              </Button>
            )}
          </div>

          {record?.citizenNote && (
            <div className="bg-blue-50/70 p-3 rounded-xl border border-blue-200/70 text-xs">
              <div className="font-semibold text-blue-900 mb-0.5">
                Ghi chú của thanh niên:
              </div>
              <div className="text-gray-800 whitespace-pre-wrap">
                {record.citizenNote}
              </div>
            </div>
          )}

          {groupedCitizenDocs.length === 0 ? (
            <div className="text-center py-8 text-xs text-gray-400 bg-gray-50/60 rounded-xl border border-dashed border-gray-200">
              Thanh niên chưa tải ảnh giấy tờ nào qua cổng tự tải
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {groupedCitizenDocs.map((group) => (
                <div
                  key={group.slotKey}
                  className="bg-gray-50/80 p-3 rounded-xl border border-gray-200/80 space-y-2"
                >
                  <div className="text-xs font-bold text-gray-800 flex items-center justify-between">
                    <span>{group.label}</span>
                    <Tag color="blue" className="m-0 text-[10px]">
                      {group.photos.length} ảnh
                    </Tag>
                  </div>
                  <Image.PreviewGroup
                    items={group.photos.map(
                      (p) =>
                        `${BASE_URL}v1/api/exam-records/${record._id}/citizen-documents/${p.id}`,
                    )}
                  >
                    <div className="grid grid-cols-3 gap-2">
                      {group.photos.map((docPhoto) => {
                        const docUrl = `${BASE_URL}v1/api/exam-records/${record._id}/citizen-documents/${docPhoto.id}`;
                        const isPrimary = !!docPhoto.isPrimary;
                        return (
                          <div
                            key={docPhoto.id}
                            className={`rounded-lg overflow-hidden border bg-white flex flex-col ${
                              isPrimary
                                ? "border-amber-400 ring-2 ring-amber-400/30"
                                : "border-gray-200"
                            }`}
                          >
                            <div className="relative aspect-[4/3] w-full bg-gray-100 overflow-hidden flex items-center justify-center">
                              <Image
                                src={docUrl}
                                alt={group.label}
                                width="100%"
                                height="100%"
                                className="!w-full !h-full !object-cover"
                                rootClassName="w-full h-full flex items-center justify-center"
                              />
                              {isPrimary && (
                                <div className="absolute top-1 left-1 bg-amber-500 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full flex items-center gap-0.5 shadow-sm pointer-events-none z-10">
                                  <StarFilled className="text-[9px]" /> Chính
                                </div>
                              )}
                            </div>
                            <div className="p-1 bg-white border-t border-gray-100 flex items-center justify-center">
                              {isPrimary ? (
                                <span className="text-[10px] text-amber-600 font-semibold">
                                  Ảnh chính
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  disabled={isSettingPrimaryCitizenDoc}
                                  onClick={() =>
                                    setPrimaryCitizenDoc({
                                      id: record._id,
                                      photoId: docPhoto.id,
                                    })
                                  }
                                  className="text-[10px] text-blue-600 hover:text-amber-600 font-medium flex items-center gap-0.5 cursor-pointer bg-transparent border-0 p-0"
                                >
                                  <StarOutlined /> Đặt chính
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </Image.PreviewGroup>
                </div>
              ))}
            </div>
          )}
        </div>
      ),
    },
    {
      key: "tattoos",
      label: (
        <span className="flex items-center gap-1.5 text-xs sm:text-sm font-medium">
          <HighlightOutlined />
          <span>Hình xăm ({activeTattooPhotos.length})</span>
        </span>
      ),
      children: (
        <div className="space-y-3 pt-1">
          <div className="flex items-center justify-between flex-wrap gap-2 bg-purple-50/60 p-2.5 rounded-xl border border-purple-200/80">
            <span className="text-xs font-medium text-purple-900">
              Ảnh hình xăm do cán bộ chụp/tải lên (mặc định 3 ô, có thể thêm)
            </span>
            <Button
              size="small"
              type="dashed"
              icon={<PlusOutlined />}
              onClick={() => setTattooSlotCount((c) => c + 1)}
              className="text-xs font-semibold text-purple-700 border-purple-400"
            >
              Thêm ô hình xăm
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {Array.from({ length: tattooSlotCount }, (_, i) => i + 1).map(
              (slotIndex) => {
                const slotPhotos = tattooPhotosBySlot[slotIndex] || [];
                const isSlotUploading =
                  isUploadingTattoo && uploadingTattooSlot === slotIndex;

                return (
                  <div
                    key={slotIndex}
                    className={`rounded-xl border p-2.5 flex flex-col justify-between gap-2 ${
                      slotPhotos.length > 0
                        ? "bg-purple-50/40 border-purple-200"
                        : "bg-gray-50/60 border-gray-200"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-gray-800">
                        Hình xăm {slotIndex}
                      </span>
                      {slotPhotos.length > 0 && (
                        <Tag color="purple" className="m-0 text-[10px]">
                          {slotPhotos.length} ảnh
                        </Tag>
                      )}
                    </div>

                    {slotPhotos.length > 0 ? (
                      <Image.PreviewGroup
                        items={slotPhotos.map(
                          (p) =>
                            `${BASE_URL}v1/api/exam-records/${record._id}/tattoo-photos/${p.id}`,
                        )}
                      >
                        <div className="space-y-1.5">
                          {slotPhotos.map((tp) => {
                            const tpUrl = `${BASE_URL}v1/api/exam-records/${record._id}/tattoo-photos/${tp.id}`;
                            return (
                              <div
                                key={tp.id}
                                className="relative rounded-lg overflow-hidden border border-purple-200 bg-white"
                              >
                                <div className="aspect-[4/3] w-full bg-black/5 overflow-hidden flex items-center justify-center">
                                  <Image
                                    src={tpUrl}
                                    alt={`Hình xăm ${slotIndex}`}
                                    width="100%"
                                    height="100%"
                                    className="!w-full !h-full !object-cover"
                                    rootClassName="w-full h-full flex items-center justify-center"
                                  />
                                </div>
                                <div className="p-1 flex items-center justify-between bg-white border-t border-gray-100 text-[10px]">
                                  <span className="text-gray-500 truncate">
                                    {tp.capturedAt
                                      ? new Date(
                                          tp.capturedAt,
                                        ).toLocaleTimeString("vi-VN", {
                                          hour: "2-digit",
                                          minute: "2-digit",
                                        })
                                      : ""}
                                  </span>
                                  <Popconfirm
                                    title="Xóa ảnh hình xăm này?"
                                    okText="Xóa"
                                    cancelText="Hủy"
                                    okType="danger"
                                    onConfirm={() =>
                                      deleteTattooPhoto({
                                        id: record._id,
                                        photoId: tp.id,
                                      })
                                    }
                                  >
                                    <button
                                      type="button"
                                      disabled={isDeletingTattoo}
                                      className="icon-btn-clean text-gray-400 hover:text-red-600 p-0.5 cursor-pointer bg-transparent border-0"
                                      title="Xóa ảnh hình xăm"
                                    >
                                      <DeleteOutlined />
                                    </button>
                                  </Popconfirm>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </Image.PreviewGroup>
                    ) : (
                      <div className="aspect-[4/3] rounded-lg border border-dashed border-gray-300 bg-white/70 flex flex-col items-center justify-center text-gray-400 text-[11px]">
                        <CameraOutlined className="text-xl mb-1" />
                        <span>Chưa có ảnh</span>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-1.5">
                      <Button
                        size="small"
                        type="primary"
                        icon={<CameraOutlined />}
                        loading={
                          isSlotUploading && uploadingTattooSource === "camera"
                        }
                        onClick={() =>
                          handleTriggerTattooUpload(slotIndex, "camera")
                        }
                        className="text-[11px] px-1 bg-purple-600 hover:bg-purple-700 border-purple-600"
                      >
                        Chụp
                      </Button>
                      <Button
                        size="small"
                        icon={<PictureOutlined />}
                        loading={
                          isSlotUploading && uploadingTattooSource === "library"
                        }
                        onClick={() =>
                          handleTriggerTattooUpload(slotIndex, "library")
                        }
                        className="text-[11px] px-1 text-gray-700"
                      >
                        Thư viện
                      </Button>
                    </div>
                  </div>
                );
              },
            )}
          </div>
        </div>
      ),
    },
    {
      key: "health",
      label: (
        <span className="flex items-center gap-1.5 text-xs sm:text-sm font-medium">
          <MedicineBoxOutlined />
          <span>Khám sức khỏe</span>
        </span>
      ),
      children: (
        <div className="space-y-3 pt-1">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <span className="font-bold text-gray-800 text-xs uppercase tracking-wide flex items-center gap-1.5">
              <MedicineBoxOutlined className="text-emerald-700" />
              Kết quả khám sức khỏe sơ tuyển
            </span>
            {record?.healthExam?.isQualified === true ? (
              <Tag
                color="success"
                className="text-xs px-2.5 py-0.5 rounded-full font-semibold m-0 flex items-center gap-1"
              >
                <CheckCircleFilled /> ĐỦ ĐIỀU KIỆN
              </Tag>
            ) : record?.healthExam?.isDisqualified === true ? (
              <Tag
                color="error"
                className="text-xs px-2.5 py-0.5 rounded-full font-semibold m-0 flex items-center gap-1"
              >
                <CloseCircleFilled /> KHÔNG ĐỦ ĐIỀU KIỆN
              </Tag>
            ) : (
              <Tag
                color="default"
                className="text-xs px-2.5 py-0.5 rounded-full text-gray-500 m-0"
              >
                CHƯA KẾT LUẬN
              </Tag>
            )}
          </div>

          {record?.healthExam?.isQualified !== null &&
          record?.healthExam?.isQualified !== undefined ? (
            <div className="space-y-3">
              <div className="bg-emerald-50/60 p-3 rounded-xl border border-emerald-200/70 grid grid-cols-3 gap-3 text-xs">
                <div>
                  <span className="text-gray-500 text-[11px]">Cao (cm):</span>
                  <div className="font-bold text-emerald-950 text-base mt-0.5">
                    {record.healthExam.physical?.height
                      ? `${record.healthExam.physical.height} cm`
                      : "---"}
                  </div>
                </div>
                <div>
                  <span className="text-gray-500 text-[11px]">
                    Cân nặng (kg):
                  </span>
                  <div className="font-bold text-emerald-950 text-base mt-0.5">
                    {record.healthExam.physical?.weight
                      ? `${record.healthExam.physical.weight} kg`
                      : "---"}
                  </div>
                </div>
                <div>
                  <span className="text-gray-500 text-[11px]">
                    Vòng ngực TB:
                  </span>
                  <div className="font-bold text-emerald-950 text-base mt-0.5">
                    {record.healthExam.physical?.chest
                      ? `${record.healthExam.physical.chest} cm`
                      : "---"}
                  </div>
                </div>
              </div>

              <div className="text-xs space-y-2 bg-gray-50/80 p-3 rounded-xl border border-gray-200/70">
                <div>
                  <span className="text-gray-500 font-medium">
                    Tình trạng sức khỏe & bệnh tật:
                  </span>
                  <div className="text-gray-900 mt-0.5 font-medium">
                    {record.healthExam.healthStatus ||
                      "Bình thường / Chưa ghi nhận bệnh tật"}
                  </div>
                </div>

                {record.healthExam.isDisqualified && (
                  <div className="bg-rose-50 border border-rose-200 p-2.5 rounded-lg space-y-1 text-rose-900 text-xs">
                    {record.healthExam.exemptCategory && (
                      <div>
                        <span className="font-semibold text-rose-800">
                          Thuộc diện miễn:{" "}
                        </span>
                        <span>{record.healthExam.exemptCategory}</span>
                      </div>
                    )}
                    {record.healthExam.otherReason && (
                      <div>
                        <span className="font-semibold text-rose-800">
                          Lý do khác (ghi cụ thể):{" "}
                        </span>
                        <span>{record.healthExam.otherReason}</span>
                      </div>
                    )}
                  </div>
                )}

                {record.healthExam.healthNote && (
                  <div>
                    <span className="text-gray-500 font-medium">
                      Ghi chú sức khỏe:
                    </span>
                    <div className="text-gray-800 italic mt-0.5">
                      {record.healthExam.healthNote}
                    </div>
                  </div>
                )}

                {record.healthExam.updatedAt && (
                  <div className="text-[11px] text-gray-400 pt-1.5 border-t border-gray-200/60 flex items-center justify-between">
                    <span>
                      Cập nhật:{" "}
                      {new Date(record.healthExam.updatedAt).toLocaleString(
                        "vi-VN",
                      )}
                    </span>
                    {record.healthExam.updatedBy && (
                      <span>
                        Bởi: <b>{record.healthExam.updatedBy}</b>
                      </span>
                    )}
                  </div>
                )}
              </div>

              <Button
                type="default"
                size="middle"
                icon={<EditOutlined />}
                onClick={() => refHealthModal.current?.open(record)}
                className="text-xs font-semibold text-emerald-800 border-emerald-300 hover:bg-emerald-50"
              >
                Chỉnh sửa kết quả khám sức khỏe
              </Button>
            </div>
          ) : (
            <div className="border border-dashed border-gray-200 rounded-xl p-6 text-center bg-gray-50/40 space-y-2.5">
              <MedicineBoxOutlined className="text-3xl text-emerald-500" />
              <div className="text-xs text-gray-500">
                Chưa nhập thông tin thể lực và sức khỏe sơ tuyển
              </div>
              <Button
                type="primary"
                size="middle"
                icon={<MedicineBoxOutlined />}
                onClick={() => refHealthModal.current?.open(record)}
                className="btn-emerald font-semibold text-xs text-white"
              >
                Nhập thông tin khám sức khỏe sơ tuyển
              </Button>
            </div>
          )}
        </div>
      ),
    },
    {
      key: "history",
      label: (
        <span className="flex items-center gap-1.5 text-xs sm:text-sm font-medium">
          <HistoryOutlined />
          <span>Lịch sử ({auditLogs.length})</span>
        </span>
      ),
      children: (
        <div className="pt-2">
          {isAuditLoading ? (
            <div className="text-center py-6 text-xs text-gray-400">
              Đang tải lịch sử...
            </div>
          ) : auditLogs.length === 0 ? (
            <div className="text-center py-6 text-xs text-gray-400">
              Chưa có lịch sử thao tác nào
            </div>
          ) : (
            <div className="max-h-[55vh] overflow-y-auto pr-2 pt-1">
              <Timeline
                items={auditLogs.map((log) => ({
                  color:
                    log.action.includes("undo") || log.action.includes("delete")
                      ? "red"
                      : "green",
                  children: (
                    <div className="text-xs">
                      <div className="font-semibold text-gray-800">
                        {translateAuditAction(log.action)}
                      </div>
                      <div className="text-[11px] text-gray-500 mt-0.5">
                        Thực hiện bởi:{" "}
                        <b>{log.actorName || log.actorId || "Hệ thống"}</b>
                      </div>
                      <div className="text-[10px] text-gray-400 mt-0.5">
                        {new Date(log.createdAt).toLocaleString("vi-VN")}
                      </div>
                    </div>
                  ),
                }))}
              />
            </div>
          )}
        </div>
      ),
    },
  ];

  return (
    <>
      <Modal
        open={isOpen}
        onCancel={handleClose}
        footer={null}
        centered
        destroyOnClose
        width={960}
        style={{ maxWidth: "calc(100vw - 16px)", top: 12 }}
        title={
          <div className="flex items-center justify-between gap-2 pr-6 flex-wrap">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs bg-gray-100 text-gray-700 font-bold px-2 py-0.5 rounded shrink-0">
                STT: {citizen.idx || citizen.index || "---"}
              </span>
              <span className="text-base sm:text-lg font-bold text-gray-900 truncate">
                {citizen.fullName || "Hồ sơ công dân"}
              </span>
              {session?.name && (
                <Tag color="blue" className="text-[11px] m-0 hidden sm:inline-block">
                  {session.phase === "preliminary" ? "Sơ tuyển" : "Chính thức"}
                </Tag>
              )}
            </div>

            {record && (
              <Button
                size="small"
                type="primary"
                icon={<SoundOutlined />}
                onClick={() => speakCitizen(record)}
                className="text-xs font-semibold bg-blue-600 hover:bg-blue-700 border-blue-600 shrink-0"
              >
                Gọi loa
              </Button>
            )}
          </div>
        }
      >
        {isRecordLoading && !record ? (
          <div className="py-12 text-center">
            <Spin size="large" />
            <div className="text-gray-500 mt-3 text-sm">
              Đang tải hồ sơ công dân...
            </div>
          </div>
        ) : !record ? (
          <div className="py-8 text-center">
            <Empty description="Không tìm thấy hồ sơ khám tuyển" />
          </div>
        ) : (
          <div className="space-y-2">
            {/* Compact Status Summary Strip */}
            <div className="flex flex-wrap items-center gap-1.5 pb-1 border-b border-gray-100 text-xs">
              <span className="font-mono text-gray-600 bg-gray-100 px-2 py-0.5 rounded text-[11px]">
                CCCD: <b>{citizen._id || "---"}</b>
              </span>
              <span className="text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded text-[11px] font-medium">
                Thôn: {record.village || citizen.village || "---"}
              </span>
              <Tag
                color={isArrived ? "success" : "default"}
                className="m-0 text-[11px]"
              >
                {isArrived ? "Đã đến" : "Chưa đến"}
              </Tag>
              {isAtStation && (
                <Tag color="cyan" className="m-0 text-[11px]">
                  Đã lên trạm
                </Tag>
              )}
              {hasCitizenUpload && (
                <Tag
                  color={isCitizenChecked ? "green" : "orange"}
                  className="m-0 text-[11px]"
                >
                  {isCitizenChecked ? "Đã duyệt HS TN" : "TN mới up HS"}
                </Tag>
              )}
            </div>

            {/* Tabbed Content */}
            <div className="max-h-[72vh] overflow-y-auto pr-1">
              <Tabs
                activeKey={activeTab}
                onChange={setActiveTab}
                items={tabItems}
                size="small"
                className="citizen-detail-tabs"
              />
            </div>
          </div>
        )}

        {/* Hidden file inputs */}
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
        <input
          ref={tattooCameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={handleTattooFileChange}
        />
        <input
          ref={tattooLibraryInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleTattooFileChange}
        />
      </Modal>

      {/* Health Examination Popup Modal */}
      <HealthExamModal ref={refHealthModal} record={record} />
    </>
  );
};

export default React.forwardRef(CitizenDetailModal);
