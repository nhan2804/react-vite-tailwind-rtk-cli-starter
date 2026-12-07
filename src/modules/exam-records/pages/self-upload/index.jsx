import React, { useState, useEffect, useRef, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Input,
  Button,
  Tag,
  Image,
  Alert,
  Spin,
  Divider,
  Card,
} from "antd";
import {
  SearchOutlined,
  CameraOutlined,
  PictureOutlined,
  StarFilled,
  StarOutlined,
  PlusOutlined,
  SaveOutlined,
  CheckCircleFilled,
  ClockCircleOutlined,
  IdcardOutlined,
  UserOutlined,
  SwapOutlined,
  FileTextOutlined,
} from "@ant-design/icons";
import { toast } from "react-toastify";
import {
  lookupCitizenSelfUpload,
  uploadCitizenDocumentPublic,
  setPrimaryCitizenDocumentPublic,
  updateCitizenSlotLabelPublic,
  updateCitizenSelfNotePublic,
} from "../../services/index";
import { FIXED_DOCUMENT_GROUPS } from "../../constants/documentCategories";
import { BASE_URL } from "@config/axios";

const { TextArea } = Input;

const DocumentSlotCard = ({
  title,
  slotKey,
  category,
  photos = [],
  recordId,
  isUploading,
  uploadSource,
  isSettingPrimary,
  onTriggerUpload,
  onSetPrimary,
  isOther = false,
  customLabel = "",
  onLabelChange,
  onLabelBlur,
}) => {
  const hasPhotos = photos.length > 0;
  const sortedPhotos = useMemo(() => {
    return [...photos].sort((a, b) => {
      if (a.isPrimary && !b.isPrimary) return -1;
      if (!a.isPrimary && b.isPrimary) return 1;
      return new Date(b.uploadedAt) - new Date(a.uploadedAt);
    });
  }, [photos]);

  return (
    <div
      className={`rounded-xl border p-3 transition-all space-y-2.5 ${
        hasPhotos
          ? "bg-emerald-50/30 border-emerald-200"
          : "bg-white border-gray-200"
      }`}
    >
      {/* Slot Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-semibold text-sm text-gray-800">
          {hasPhotos ? (
            <CheckCircleFilled className="text-emerald-600 text-sm shrink-0" />
          ) : (
            <span className="w-2 h-2 rounded-full bg-gray-300 shrink-0" />
          )}
          <span>{title}</span>
        </div>
        {hasPhotos ? (
          <Tag color="success" className="m-0 text-[11px] font-medium">
            Đã tải ({photos.length} ảnh)
          </Tag>
        ) : (
          <Tag color="default" className="m-0 text-[11px] text-gray-500">
            Chưa tải
          </Tag>
        )}
      </div>

      {/* Custom label input for "Bằng khác" */}
      {isOther && (
        <div>
          <Input
            size="middle"
            value={customLabel}
            onChange={(e) => onLabelChange?.(slotKey, e.target.value)}
            onBlur={() => onLabelBlur?.(slotKey)}
            placeholder="Nhập tên bằng/chứng chỉ (VD: Bằng lái xe, Chứng chỉ nghề...)"
            className="rounded-lg text-xs"
            prefix={<FileTextOutlined className="text-gray-400" />}
          />
        </div>
      )}

      {/* Uploaded Photos Grid */}
      {hasPhotos && (
        <Image.PreviewGroup
          items={sortedPhotos.map(
            (p) => `${BASE_URL}v1/api/exam-records/${recordId}/citizen-documents/${p.id}`
          )}
        >
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {sortedPhotos.map((photo) => {
              const photoUrl = `${BASE_URL}v1/api/exam-records/${recordId}/citizen-documents/${photo.id}`;
              const isPrimary = !!photo.isPrimary;
              return (
                <div
                  key={photo.id}
                  className={`rounded-lg overflow-hidden border bg-white flex flex-col ${
                    isPrimary
                      ? "border-amber-400 ring-2 ring-amber-400/30"
                      : "border-gray-200"
                  }`}
                >
                  <div className="relative aspect-[4/3] w-full bg-gray-100 overflow-hidden flex items-center justify-center">
                    <Image
                      src={photoUrl}
                      alt={title}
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
                      <span className="text-[10px] text-amber-600 font-semibold flex items-center gap-0.5">
                        <StarFilled /> Ảnh chính
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={isSettingPrimary}
                        onClick={() => onSetPrimary(photo.id)}
                        className="text-[10px] text-blue-600 hover:text-amber-600 font-medium flex items-center gap-0.5 cursor-pointer bg-transparent border-0 p-0"
                      >
                        <StarOutlined /> Chọn chính
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </Image.PreviewGroup>
      )}

      {/* Upload Action Buttons */}
      <div className="grid grid-cols-2 gap-2 pt-0.5">
        <Button
          type="primary"
          size="middle"
          icon={<CameraOutlined />}
          onClick={() =>
            onTriggerUpload({ category, slotKey, source: "camera" })
          }
          loading={isUploading && uploadSource === "camera"}
          className="btn-army text-xs font-semibold"
        >
          {hasPhotos ? "Chụp thêm ảnh" : "Chụp ảnh"}
        </Button>
        <Button
          size="middle"
          icon={<PictureOutlined />}
          onClick={() =>
            onTriggerUpload({ category, slotKey, source: "library" })
          }
          loading={isUploading && uploadSource === "library"}
          className="text-xs font-semibold text-gray-700 hover:text-emerald-700 hover:border-emerald-700"
        >
          {hasPhotos ? "Thêm từ thư viện" : "Chọn thư viện"}
        </Button>
      </div>
    </div>
  );
};

export const CitizenSelfUploadPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCccd = searchParams.get("cccd") || "";

  const [cccdInput, setCccdInput] = useState(initialCccd);
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [lookupError, setLookupError] = useState("");
  const [profileData, setProfileData] = useState(null);

  // Other degrees dynamic slots
  const [otherSlots, setOtherSlots] = useState(["degree_other_1"]);
  const [otherLabels, setOtherLabels] = useState({ degree_other_1: "" });

  // Citizen note state
  const [citizenNote, setCitizenNote] = useState("");
  const [isSavingNote, setIsSavingNote] = useState(false);

  // Upload state
  const cameraInputRef = useRef(null);
  const libraryInputRef = useRef(null);
  const [activeUploadTarget, setActiveUploadTarget] = useState(null); // { category, slotKey, source }
  const [uploadingSlotKey, setUploadingSlotKey] = useState(null);
  const [uploadingSource, setUploadingSource] = useState(null);
  const [isSettingPrimary, setIsSettingPrimary] = useState(false);

  const syncProfileState = (data) => {
    setProfileData(data);
    setCitizenNote(data?.citizenNote || "");

    const docs = data?.citizenDocuments || [];
    const existingOtherKeys = Array.from(
      new Set(
        docs
          .filter((d) => d.category === "degree_other" && d.slotKey)
          .map((d) => d.slotKey)
      )
    ).sort((a, b) => a.localeCompare(b, "vi", { numeric: true }));

    setOtherSlots((prev) => {
      const merged = Array.from(
        new Set([...(existingOtherKeys.length > 0 ? existingOtherKeys : ["degree_other_1"]), ...prev])
      ).sort((a, b) => a.localeCompare(b, "vi", { numeric: true }));
      return merged;
    });

    setOtherLabels((prev) => {
      const next = { ...prev };
      for (const d of docs) {
        if (d.category === "degree_other" && d.slotKey && d.customLabel) {
          next[d.slotKey] = d.customLabel;
        }
      }
      return next;
    });
  };

  const handleLookup = async (targetCccd) => {
    const clean = (targetCccd ?? cccdInput).trim();
    if (!clean) {
      setLookupError("Vui lòng nhập số CCCD của bạn.");
      return;
    }

    try {
      setIsLookingUp(true);
      setLookupError("");
      const data = await lookupCitizenSelfUpload(clean);
      syncProfileState(data);
      setSearchParams({ cccd: clean });
    } catch (err) {
      setProfileData(null);
      setLookupError(
        err?.response?.data?.message ||
          "Không tìm thấy hồ sơ công dân với số CCCD này."
      );
    } finally {
      setIsLookingUp(false);
    }
  };

  useEffect(() => {
    if (initialCccd) {
      handleLookup(initialCccd);
    }
  }, []);

  const handleResetLookup = () => {
    setProfileData(null);
    setLookupError("");
    setOtherSlots(["degree_other_1"]);
    setOtherLabels({ degree_other_1: "" });
    setSearchParams({});
  };

  const handleTriggerUpload = ({ category, slotKey, source }) => {
    setActiveUploadTarget({ category, slotKey, source });
    const inputEl =
      source === "camera" ? cameraInputRef.current : libraryInputRef.current;
    if (inputEl) {
      inputEl.value = "";
      inputEl.click();
    }
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !activeUploadTarget || !profileData) return;

    const { category, slotKey, source } = activeUploadTarget;
    const customLabel =
      category === "degree_other" ? otherLabels[slotKey] || "" : "";

    try {
      setUploadingSlotKey(slotKey);
      setUploadingSource(source);

      const res = await uploadCitizenDocumentPublic({
        recordId: profileData.recordId,
        file,
        cccd: profileData.cccd,
        category,
        slotKey,
        customLabel,
      });

      if (res?.data) {
        syncProfileState(res.data);
      }
      toast.success("Tải ảnh lên thành công! Đã chọn làm ảnh chính.");
    } catch (err) {
      toast.error(
        err?.response?.data?.message || "Tải ảnh lên thất bại, vui lòng thử lại."
      );
    } finally {
      setUploadingSlotKey(null);
      setUploadingSource(null);
      setActiveUploadTarget(null);
      e.target.value = "";
    }
  };

  const handleSetPrimary = async (photoId) => {
    if (!profileData) return;
    try {
      setIsSettingPrimary(true);
      const updated = await setPrimaryCitizenDocumentPublic({
        recordId: profileData.recordId,
        photoId,
        cccd: profileData.cccd,
      });
      syncProfileState(updated);
      toast.success("Đã cập nhật ảnh chính!");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Cập nhật ảnh chính thất bại");
    } finally {
      setIsSettingPrimary(false);
    }
  };

  const handleAddOtherDegree = () => {
    const nextIdx = otherSlots.length + 1;
    let candidate = `degree_other_${nextIdx}`;
    let counter = nextIdx;
    while (otherSlots.includes(candidate)) {
      counter++;
      candidate = `degree_other_${counter}`;
    }
    setOtherSlots((prev) => [...prev, candidate]);
    setOtherLabels((prev) => ({ ...prev, [candidate]: "" }));
  };

  const handleOtherLabelChange = (slotKey, value) => {
    setOtherLabels((prev) => ({ ...prev, [slotKey]: value }));
  };

  const handleOtherLabelBlur = async (slotKey) => {
    if (!profileData) return;
    const docsInSlot = (profileData.citizenDocuments || []).filter(
      (d) => d.slotKey === slotKey
    );
    if (docsInSlot.length === 0) return;

    try {
      const updated = await updateCitizenSlotLabelPublic({
        recordId: profileData.recordId,
        cccd: profileData.cccd,
        slotKey,
        customLabel: otherLabels[slotKey] || "",
      });
      syncProfileState(updated);
    } catch (err) {
      console.error("Save slot label error:", err);
    }
  };

  const handleSaveNote = async () => {
    if (!profileData) return;
    try {
      setIsSavingNote(true);
      const updated = await updateCitizenSelfNotePublic({
        recordId: profileData.recordId,
        cccd: profileData.cccd,
        citizenNote,
      });
      syncProfileState(updated);
      toast.success("Đã lưu ghi chú của bạn!");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Lưu ghi chú thất bại");
    } finally {
      setIsSavingNote(false);
    }
  };

  const docsBySlot = useMemo(() => {
    const map = {};
    for (const d of profileData?.citizenDocuments || []) {
      const key = d.slotKey || d.category;
      if (!map[key]) map[key] = [];
      map[key].push(d);
    }
    return map;
  }, [profileData?.citizenDocuments]);

  const totalUploadedPhotos = profileData?.citizenDocuments?.length || 0;

  return (
    <div className="min-h-screen bg-gray-50 pb-16">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-[#18392B] to-[#23533F] text-white px-4 py-4 shadow-md">
        <div className="max-w-4xl mx-auto flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center text-xl shrink-0">
            <IdcardOutlined />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-bold leading-tight m-0 text-white">
              Cổng Tự Tải Ảnh Hồ Sơ Công Dân
            </h1>
            <p className="text-xs text-emerald-100 m-0 mt-0.5">
              Khám tuyển Nghĩa vụ Quân sự / Nghĩa vụ Công an
            </p>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-3 sm:px-4 py-4 space-y-4">
        {/* Step 1: CCCD Input Form */}
        {!profileData ? (
          <div className="max-w-md mx-auto bg-white rounded-2xl p-5 shadow-sm border border-gray-100 space-y-4">
            <div className="text-center space-y-1">
              <div className="w-12 h-12 mx-auto rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center text-2xl">
                <UserOutlined />
              </div>
              <h2 className="text-base font-bold text-gray-900 m-0">
                Nhập số CCCD để tải hồ sơ
              </h2>
              <p className="text-xs text-gray-500 m-0">
                Nhập chính xác 12 chữ số Căn cước công dân của bạn
              </p>
            </div>

            <div className="space-y-2.5">
              <Input
                size="large"
                value={cccdInput}
                onChange={(e) => setCccdInput(e.target.value)}
                onPressEnter={() => handleLookup()}
                placeholder="Nhập số CCCD (12 chữ số)..."
                prefix={<IdcardOutlined className="text-gray-400" />}
                allowClear
                inputMode="numeric"
                className="rounded-xl font-mono text-base"
              />

              {lookupError && (
                <Alert
                  type="error"
                  showIcon
                  message={lookupError}
                  className="rounded-xl text-xs"
                />
              )}

              <Button
                type="primary"
                size="large"
                block
                icon={<SearchOutlined />}
                loading={isLookingUp}
                onClick={() => handleLookup()}
                className="btn-army font-bold rounded-xl h-11"
              >
                Tra cứu & Tải ảnh hồ sơ
              </Button>
            </div>

            <div className="bg-blue-50/60 border border-blue-100 rounded-xl p-3 text-xs text-blue-900 space-y-1">
              <div className="font-semibold">Hướng dẫn:</div>
              <div>• Chuẩn bị sẵn ảnh chụp rõ nét CCCD bản thân, cha, mẹ và các bằng cấp liên quan.</div>
              <div>• Nếu chụp lại ảnh mới, hệ thống tự động lưu thêm và chọn ảnh mới làm ảnh chính.</div>
            </div>
          </div>
        ) : (
          <>
            {/* Citizen Profile Header Card */}
            <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wide">
                    Thông tin công dân
                  </div>
                  <h2 className="text-lg font-bold text-gray-900 m-0 mt-0.5">
                    {profileData.citizen?.fullName}
                  </h2>
                  <div className="text-xs text-gray-600 mt-1 space-y-0.5">
                    <div>
                      CCCD:{" "}
                      <span className="font-mono font-bold text-gray-900">
                        {profileData.cccd}
                      </span>
                    </div>
                    <div>
                      Ngày sinh: <b>{profileData.citizen?.birthDate || "---"}</b>{" "}
                      • Thôn:{" "}
                      <b className="text-emerald-800">
                        {profileData.citizen?.village || "---"}
                      </b>
                    </div>
                    {profileData.session?.name && (
                      <div>
                        Đợt khám:{" "}
                        <b className="text-blue-700">
                          {profileData.session.name}
                        </b>
                      </div>
                    )}
                  </div>
                </div>

                <Button
                  size="small"
                  icon={<SwapOutlined />}
                  onClick={handleResetLookup}
                  className="text-xs shrink-0"
                >
                  Đổi CCCD
                </Button>
              </div>

              {/* Upload Status Banner */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-100 text-xs">
                <div className="font-medium text-gray-700">
                  Tổng ảnh đã tải lên:{" "}
                  <b className="text-emerald-700 text-sm">
                    {totalUploadedPhotos}
                  </b>{" "}
                  ảnh
                </div>
                {profileData.citizenUpload?.checked ? (
                  <Tag
                    color="success"
                    icon={<CheckCircleFilled />}
                    className="m-0 font-semibold"
                  >
                    Cán bộ đã kiểm tra
                  </Tag>
                ) : totalUploadedPhotos > 0 || profileData.citizenNote ? (
                  <Tag
                    color="processing"
                    icon={<ClockCircleOutlined />}
                    className="m-0 font-semibold"
                  >
                    Đã gửi - Chờ cán bộ kiểm tra
                  </Tag>
                ) : (
                  <Tag color="default" className="m-0">
                    Chưa tải ảnh nào
                  </Tag>
                )}
              </div>
            </div>

            {/* Fixed Document Groups */}
            {FIXED_DOCUMENT_GROUPS.map((group) => (
              <div
                key={group.groupKey}
                className="bg-white rounded-2xl p-3.5 shadow-sm border border-gray-100 space-y-2.5"
              >
                <div className="text-xs font-bold text-gray-800 uppercase tracking-wide border-l-4 border-emerald-700 pl-2">
                  {group.title}
                </div>
                <div
                  className={`grid grid-cols-1 ${
                    group.slots.length === 2
                      ? "md:grid-cols-2"
                      : "md:grid-cols-3"
                  } gap-3`}
                >
                  {group.slots.map((slot) => (
                    <DocumentSlotCard
                      key={slot.slotKey}
                      title={slot.label}
                      slotKey={slot.slotKey}
                      category={slot.category}
                      photos={docsBySlot[slot.slotKey] || []}
                      recordId={profileData.recordId}
                      isUploading={uploadingSlotKey === slot.slotKey}
                      uploadSource={uploadingSource}
                      isSettingPrimary={isSettingPrimary}
                      onTriggerUpload={handleTriggerUpload}
                      onSetPrimary={handleSetPrimary}
                    />
                  ))}
                </div>
              </div>
            ))}

            {/* Dynamic "Bằng khác 1, 2, 3..." Section */}
            <div className="bg-white rounded-2xl p-3.5 shadow-sm border border-gray-100 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold text-gray-800 uppercase tracking-wide border-l-4 border-amber-500 pl-2">
                  Bằng cấp / Chứng chỉ khác
                </div>
                <Button
                  size="small"
                  type="dashed"
                  icon={<PlusOutlined />}
                  onClick={handleAddOtherDegree}
                  className="text-xs font-semibold text-emerald-700 border-emerald-400"
                >
                  Thêm bằng khác
                </Button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {otherSlots.map((slotKey, index) => (
                  <DocumentSlotCard
                    key={slotKey}
                    title={`Bằng khác ${index + 1}`}
                    slotKey={slotKey}
                    category="degree_other"
                    photos={docsBySlot[slotKey] || []}
                    recordId={profileData.recordId}
                    isUploading={uploadingSlotKey === slotKey}
                    uploadSource={uploadingSource}
                    isSettingPrimary={isSettingPrimary}
                    onTriggerUpload={handleTriggerUpload}
                    onSetPrimary={handleSetPrimary}
                    isOther
                    customLabel={otherLabels[slotKey] || ""}
                    onLabelChange={handleOtherLabelChange}
                    onLabelBlur={handleOtherLabelBlur}
                  />
                ))}
              </div>
            </div>

            {/* Citizen Note Section */}
            <div className="bg-white rounded-2xl p-3.5 shadow-sm border border-gray-100 space-y-2.5">
              <div className="text-xs font-bold text-gray-800 uppercase tracking-wide border-l-4 border-blue-600 pl-2">
                Ghi chú của thanh niên
              </div>
              <TextArea
                rows={3}
                value={citizenNote}
                onChange={(e) => setCitizenNote(e.target.value)}
                placeholder="Nhập ghi chú thêm nếu có (VD: đang chờ cấp lại bằng, thông tin gia đình...)..."
                className="rounded-xl text-sm"
              />
              <Button
                type="primary"
                block
                icon={<SaveOutlined />}
                loading={isSavingNote}
                onClick={handleSaveNote}
                className="btn-emerald font-semibold rounded-xl h-10"
              >
                Lưu ghi chú
              </Button>
            </div>
          </>
        )}
      </div>

      {/* Hidden inputs for system camera & library */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handleFileChange}
      />
      <input
        ref={libraryInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />
    </div>
  );
};

export default CitizenSelfUploadPage;
