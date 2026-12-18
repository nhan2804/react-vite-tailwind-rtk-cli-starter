import React, { useState, useEffect, forwardRef, useImperativeHandle } from "react";
import { Modal, Button, Input, Radio, Alert, Spin, Tag } from "antd";
import {
  FileZipOutlined,
  DownloadOutlined,
  InfoCircleOutlined,
  ClearOutlined,
  CheckCircleFilled,
  ExclamationCircleOutlined,
  LoadingOutlined,
  HighlightOutlined,
  CameraOutlined,
  EditOutlined,
} from "@ant-design/icons";
import { toast } from "react-toastify";
import { exportPhotosZip, countExportPhotos } from "../services/index";

const { TextArea } = Input;

const DEFAULT_TEMPLATES = {
  exam: "{stt} - {village} - {fullName}",
  tattoo: "{stt} - {village} - {fullName} - {label}",
};

const STORAGE_TEMPLATE_KEYS = {
  exam: "nvqs_export_exam_filename_tpl",
  tattoo: "nvqs_export_tattoo_filename_tpl",
};

const TEMPLATE_TOKENS = [
  { token: "{stt}", desc: "STT" },
  { token: "{village}", desc: "Thôn" },
  { token: "{fullName}", desc: "Họ tên" },
  { token: "{cccd}", desc: "CCCD" },
  { token: "{birthDate}", desc: "Ngày sinh" },
  { token: "{date}", desc: "Ngày khám" },
  { token: "{label}", desc: "Nhãn hình xăm" },
  { token: "{photoIndex}", desc: "Thứ tự ảnh" },
  { token: "/", desc: "Thư mục" },
];

const FOLDER_PRESETS = {
  exam: [
    { label: "Phẳng", value: "{stt} - {village} - {fullName}" },
    { label: "Theo thôn/", value: "{village}/{stt} - {fullName}" },
    { label: "Theo tên/", value: "{fullName}/{stt} - {village}" },
  ],
  tattoo: [
    { label: "Phẳng", value: "{stt} - {village} - {fullName} - {label}" },
    { label: "Theo tên/", value: "{stt} - {fullName}/{label}" },
    { label: "Theo thôn/tên/", value: "{village}/{stt} - {fullName}/{label}" },
  ],
};

const cleanSeg = (str) =>
  String(str ?? "")
    .replace(/[\\/:*?"<>|]/g, "_")
    .replace(/\s+/g, " ")
    .replace(/^\.+$/, "")
    .trim();

const previewFileName = (tpl, photoType) => {
  const activeTpl = (tpl || "").trim() || DEFAULT_TEMPLATES[photoType];
  const segments = activeTpl
    .replace(/\\/g, "/")
    .split("/")
    .map((seg) =>
      cleanSeg(
        seg
          .replace(/\{stt\}/gi, "156")
          .replace(/\{village\}/gi, "Phú Yên")
          .replace(/\{fullName\}/gi, "Nguyễn Tiến Lợi")
          .replace(/\{cccd\}/gi, "049206007063")
          .replace(/\{birthDate\}/gi, "06_05_2006")
          .replace(/\{date\}/gi, "2026-10-22")
          .replace(
            /\{label\}/gi,
            photoType === "tattoo" ? "Hình xăm 1" : "Anh_kham"
          )
          .replace(/\{photoIndex\}/gi, "1")
      )
    )
    .filter((s) => s && s !== "." && s !== "..");
  return (segments.length > 0 ? segments.join("/") : "photo") + ".jpg";
};

export const ExportPhotosModal = (
  { sessionId, currentSession, selectedDate, selectedVillage },
  ref
) => {
  const [isOpen, setIsOpen] = useState(false);
  const [photoType, setPhotoType] = useState("exam"); // 'exam' | 'tattoo'
  const [cccdText, setCccdText] = useState("");
  const [scope, setScope] = useState("all_session"); // 'all_session' | 'current_filter'
  const [isExporting, setIsExporting] = useState(false);
  const [isCalculating, setIsCalculating] = useState(false);
  const [countResult, setCountResult] = useState(null);

  const [templates, setTemplates] = useState(() => {
    try {
      return {
        exam:
          localStorage.getItem(STORAGE_TEMPLATE_KEYS.exam) ||
          DEFAULT_TEMPLATES.exam,
        tattoo:
          localStorage.getItem(STORAGE_TEMPLATE_KEYS.tattoo) ||
          DEFAULT_TEMPLATES.tattoo,
      };
    } catch {
      return { ...DEFAULT_TEMPLATES };
    }
  });

  const [zipNameInput, setZipNameInput] = useState("");

  const currentTemplate = templates[photoType] ?? DEFAULT_TEMPLATES[photoType];

  const handleTemplateChange = (val) => {
    setTemplates((prev) => ({ ...prev, [photoType]: val }));
    try {
      localStorage.setItem(STORAGE_TEMPLATE_KEYS[photoType], val);
    } catch {}
  };

  const handleInsertToken = (token) => {
    const cur = currentTemplate || "";
    if (token === "/") {
      const trimmed = cur.replace(/[\s/-]+$/, "");
      handleTemplateChange(trimmed ? `${trimmed}/` : "");
      return;
    }
    const sep =
      cur && !cur.endsWith(" ") && !cur.endsWith("-") && !cur.endsWith("/")
        ? " - "
        : "";
    handleTemplateChange(`${cur}${sep}${token}`);
  };

  const buildDefaultZipName = (type) => {
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const sessionPart = currentSession?.name
      ? currentSession.name.replace(/\s+/g, "_")
      : "kham_tuyen";
    return type === "tattoo"
      ? `Anh_hinh_xam_${sessionPart}_${dateStr}`
      : `Anh_cong_dan_${sessionPart}_${dateStr}`;
  };

  useImperativeHandle(ref, () => ({
    open: (defaultType = "exam") => {
      const targetType = defaultType === "tattoo" ? "tattoo" : "exam";
      setPhotoType(targetType);
      setZipNameInput(buildDefaultZipName(targetType));
      setIsOpen(true);
    },
    close: () => {
      setIsOpen(false);
    },
  }));

  const handlePhotoTypeChange = (nextType) => {
    setPhotoType(nextType);
    setZipNameInput(buildDefaultZipName(nextType));
  };

  const handleClose = () => {
    if (isExporting) return;
    setIsOpen(false);
  };

  // Parse lines of CCCD
  const parsedCccds = cccdText
    .split(/[\r\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  // Auto calculate exportable photos count whenever inputs change (debounced)
  useEffect(() => {
    if (!isOpen || !sessionId) {
      setCountResult(null);
      return;
    }

    let isMounted = true;
    setIsCalculating(true);

    const timer = setTimeout(async () => {
      try {
        const payload = {
          sessionId,
          scope,
          scheduledDate: selectedDate,
          village: selectedVillage,
          cccds: parsedCccds,
          photoType,
        };
        const res = await countExportPhotos(payload);
        if (isMounted) {
          setCountResult(res);
        }
      } catch (err) {
        console.error("Count photos error:", err);
      } finally {
        if (isMounted) {
          setIsCalculating(false);
        }
      }
    }, 300);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [isOpen, sessionId, scope, selectedDate, selectedVillage, cccdText, photoType]);

  const handleDownload = async () => {
    if (!sessionId) {
      toast.warning("Vui lòng chọn phiên khám trước khi xuất ảnh");
      return;
    }

    if (!countResult || countResult.totalExportable === 0) {
      toast.warning("Không có ảnh nào thỏa mãn điều kiện để xuất ZIP");
      return;
    }

    try {
      setIsExporting(true);

      const payload = {
        sessionId,
        scope,
        scheduledDate: selectedDate,
        village: selectedVillage,
        cccds: parsedCccds,
        photoType,
        fileNameTemplate: currentTemplate.trim() || DEFAULT_TEMPLATES[photoType],
      };

      const blobData = await exportPhotosZip(payload);

      const cleanZipBase = (zipNameInput || buildDefaultZipName(photoType))
        .replace(/[\\/:*?"<>|]/g, "_")
        .replace(/\.zip$/i, "")
        .trim();
      const fileName = `${cleanZipBase || buildDefaultZipName(photoType)}.zip`;

      const blob = new Blob([blobData], { type: "application/zip" });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", fileName);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      toast.success(
        photoType === "tattoo"
          ? `Xuất ZIP thành công ${countResult.totalExportable} ảnh hình xăm!`
          : `Xuất ZIP thành công ${countResult.totalExportable} ảnh công dân!`
      );

      handleClose();
    } catch (err) {
      if (err?.response?.data instanceof Blob) {
        try {
          const text = await err.response.data.text();
          const json = JSON.parse(text);
          toast.error(json.message || "Xuất file ảnh thất bại");
        } catch {
          toast.error("Xuất file ảnh thất bại");
        }
      } else {
        toast.error(
          err?.response?.data?.message || err?.message || "Xuất file ảnh thất bại"
        );
      }
    } finally {
      setIsExporting(false);
    }
  };

  const isTattoo = photoType === "tattoo";

  return (
    <Modal
      open={isOpen}
      onCancel={handleClose}
      footer={null}
      centered
      destroyOnClose
      width={580}
      style={{ maxWidth: "calc(100vw - 16px)" }}
      title={
        <div className="flex items-center gap-2 pr-4 text-gray-900">
          <div
            className={`w-8 h-8 rounded-lg flex items-center justify-center text-base ${
              isTattoo
                ? "bg-purple-100 text-purple-700"
                : "bg-blue-100 text-blue-700"
            }`}
          >
            {isTattoo ? <HighlightOutlined /> : <FileZipOutlined />}
          </div>
          <div>
            <div className="font-bold text-base text-gray-900 leading-tight">
              {isTattoo
                ? "Xuất ảnh hình xăm (File ZIP)"
                : "Xuất tất cả ảnh công dân (File ZIP)"}
            </div>
            <div className="text-xs text-gray-500 font-normal mt-0.5">
              Phiên: <b>{currentSession?.name || "Chưa chọn phiên"}</b>
            </div>
          </div>
        </div>
      }
    >
      <div className="space-y-3.5 pt-2 max-h-[78vh] overflow-y-auto pr-1">
        {/* Photo Type Selector */}
        <div className="bg-gray-50 p-3 rounded-xl border border-gray-200/80 space-y-1.5">
          <div className="text-xs font-semibold text-gray-700">
            Loại hình ảnh cần xuất:
          </div>
          <Radio.Group
            value={photoType}
            onChange={(e) => handlePhotoTypeChange(e.target.value)}
            optionType="button"
            buttonStyle="solid"
            size="small"
            className="w-full grid grid-cols-2"
          >
            <Radio.Button value="exam" className="text-center text-xs font-semibold">
              <CameraOutlined className="mr-1" /> Ảnh khám sơ tuyển
            </Radio.Button>
            <Radio.Button value="tattoo" className="text-center text-xs font-semibold">
              <HighlightOutlined className="mr-1" /> Ảnh hình xăm
            </Radio.Button>
          </Radio.Group>
        </div>

        {/* Scope selector */}
        <div className="bg-gray-50 p-3 rounded-xl border border-gray-200/80 space-y-1.5">
          <div className="text-xs font-semibold text-gray-700">
            Phạm vi xuất ảnh:
          </div>
          <Radio.Group
            value={scope}
            onChange={(e) => setScope(e.target.value)}
            className="flex flex-col gap-1 text-xs"
          >
            <Radio value="all_session">
              <span className="text-xs">
                Toàn bộ phiên khám{" "}
                <span className="text-gray-400">
                  ({currentSession?.name || "Tất cả ngày/thôn"})
                </span>
              </span>
            </Radio>
            <Radio value="current_filter">
              <span className="text-xs">
                Theo bộ lọc hiện tại:{" "}
                <span className="text-blue-700 font-medium">
                  {selectedVillage !== "all" ? `Thôn ${selectedVillage}` : "Tất cả thôn"} -{" "}
                  {selectedDate !== "all" ? selectedDate : "Tất cả ngày"}
                </span>
              </span>
            </Radio>
          </Radio.Group>
        </div>

        {/* Customizable File Name Pattern & ZIP File Name */}
        <div className="bg-blue-50/40 p-3 rounded-xl border border-blue-200/80 space-y-2.5">
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-gray-800 flex items-center gap-1">
                <EditOutlined className="text-blue-600" />
                Mẫu tên từng file ảnh trong ZIP:
              </label>
              <Button
                type="link"
                size="small"
                onClick={() => handleTemplateChange(DEFAULT_TEMPLATES[photoType])}
                className="text-[11px] p-0 h-auto"
              >
                Mặc định
              </Button>
            </div>

            <Input
              size="middle"
              value={currentTemplate}
              onChange={(e) => handleTemplateChange(e.target.value)}
              placeholder={DEFAULT_TEMPLATES[photoType]}
              className="rounded-lg text-xs font-mono"
            />

            <div className="flex flex-wrap items-center gap-1 pt-0.5">
              <span className="text-[10px] text-gray-500 font-medium mr-0.5">
                Mẫu nhanh:
              </span>
              {(FOLDER_PRESETS[photoType] || []).map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => handleTemplateChange(preset.value)}
                  className={`text-[10px] rounded px-1.5 py-0.5 cursor-pointer border transition-colors ${
                    currentTemplate.trim() === preset.value
                      ? "bg-blue-600 text-white border-blue-600 font-semibold"
                      : "bg-white hover:bg-blue-50 text-gray-700 border-gray-300"
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-1 pt-0.5">
              {TEMPLATE_TOKENS.map((item) => (
                <button
                  key={item.token}
                  type="button"
                  onClick={() => handleInsertToken(item.token)}
                  className="text-[10px] bg-white hover:bg-blue-100 text-blue-800 border border-blue-200 rounded px-1.5 py-0.5 cursor-pointer transition-colors"
                  title={`Chèn ${item.desc}`}
                >
                  <code>{item.token}</code>{" "}
                  <span className="text-gray-500">({item.desc})</span>
                </button>
              ))}
            </div>

            <div className="text-[11px] text-gray-600 bg-white/80 px-2 py-1 rounded border border-blue-100">
              Xem trước đường dẫn trong ZIP:{" "}
              <code className="text-blue-700 font-semibold break-all">
                {previewFileName(currentTemplate, photoType)}
              </code>
            </div>
          </div>

          <div className="space-y-1 pt-1 border-t border-blue-200/50">
            <label className="text-xs font-semibold text-gray-700">
              Tên file ZIP tải về:
            </label>
            <Input
              size="small"
              value={zipNameInput}
              onChange={(e) => setZipNameInput(e.target.value)}
              addonAfter=".zip"
              placeholder={buildDefaultZipName(photoType)}
              className="text-xs font-mono"
            />
          </div>
        </div>

        {/* Textarea for CCCD list */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-gray-800">
              Lọc theo danh sách số CCCD (mỗi số 1 dòng):
            </label>
            {parsedCccds.length > 0 && (
              <Button
                type="link"
                size="small"
                icon={<ClearOutlined />}
                onClick={() => setCccdText("")}
                className="text-[11px] p-0 h-auto text-red-500 hover:text-red-600"
              >
                Xóa danh sách
              </Button>
            )}
          </div>

          <TextArea
            rows={4}
            value={cccdText}
            onChange={(e) => setCccdText(e.target.value)}
            placeholder="049206007063&#10;049205001234&#10;...&#10;(Bỏ trống để xuất tất cả)"
            className="rounded-lg text-xs font-mono"
          />

          <div className="flex items-center justify-between text-xs text-gray-500 pt-0.5">
            <div>
              {parsedCccds.length > 0 ? (
                <span className="text-blue-700 font-semibold bg-blue-50 px-2 py-0.5 rounded">
                  Đã nhập: {parsedCccds.length} số CCCD
                </span>
              ) : (
                <span className="text-emerald-700 font-medium bg-emerald-50 px-2 py-0.5 rounded">
                  Bỏ trống = Xuất tất cả công dân có{" "}
                  {isTattoo ? "ảnh hình xăm" : "ảnh"}
                </span>
              )}
            </div>
            <span className="text-[11px] text-gray-400">
              Cách nhau bằng dấu xuống dòng
            </span>
          </div>
        </div>

        {/* Real-time photo count calculation card */}
        <div className="transition-all duration-200">
          {isCalculating ? (
            <div className="p-2.5 rounded-xl bg-gray-50 border border-gray-200 flex items-center gap-2 text-xs text-gray-500">
              <Spin indicator={<LoadingOutlined style={{ fontSize: 16 }} spin />} />
              <span>Đang tính toán số lượng ảnh có thể xuất...</span>
            </div>
          ) : countResult ? (
            countResult.totalExportable > 0 ? (
              <div className="p-3 rounded-xl bg-emerald-50/80 border border-emerald-200 text-xs space-y-2">
                <div className="flex items-center justify-between flex-wrap gap-1.5">
                  <div className="flex items-center gap-2 font-bold text-emerald-900 text-[13px]">
                    <CheckCircleFilled className="text-emerald-600 text-base" />
                    <span>
                      Sẽ xuất được:{" "}
                      <span className="text-emerald-700 text-sm font-extrabold">
                        {countResult.totalExportable}
                      </span>{" "}
                      {isTattoo ? "ảnh hình xăm" : "ảnh"}
                      {isTattoo && countResult.totalCitizensMatched > 0 && (
                        <span className="text-xs font-medium text-emerald-800 ml-1">
                          ({countResult.totalCitizensMatched} công dân)
                        </span>
                      )}
                    </span>
                  </div>
                  <Tag color="success" className="m-0 font-medium text-[11px] px-2 py-0.5">
                    {parsedCccds.length > 0
                      ? `${countResult.matchedCccds.length} / ${countResult.totalInputCccds} CCCD có ảnh`
                      : isTattoo
                      ? "Tất cả ảnh hình xăm"
                      : "Tất cả công dân có ảnh"}
                  </Tag>
                </div>

                {countResult.missingCccds?.length > 0 && (
                  <div className="pt-2 border-t border-emerald-200/60 text-[11px] text-amber-800 space-y-1">
                    <div className="flex items-center gap-1 font-semibold">
                      <ExclamationCircleOutlined className="text-amber-600" />
                      <span>
                        Có {countResult.missingCccds.length} số CCCD không tìm thấy hoặc chưa có{" "}
                        {isTattoo ? "ảnh hình xăm" : "ảnh chụp"}:
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto p-1 bg-white/70 rounded border border-amber-200/60">
                      {countResult.missingCccds.map((c) => (
                        <span
                          key={c}
                          className="font-mono text-[10px] bg-amber-50 text-amber-800 px-1.5 py-0.5 rounded border border-amber-200"
                        >
                          {c}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-start gap-2">
                <ExclamationCircleOutlined className="text-base text-amber-600 mt-0.5 shrink-0" />
                <div className="space-y-0.5">
                  <div className="font-bold">
                    Không tìm thấy {isTattoo ? "ảnh hình xăm" : "ảnh"} nào để xuất (0 ảnh)
                  </div>
                  <div className="text-[11px] text-amber-700">
                    {countResult.totalInputCccds > 0
                      ? `Tất cả ${countResult.totalInputCccds} số CCCD đã nhập đều chưa có ảnh hoặc không thuộc phạm vi đã chọn.`
                      : `Không có công dân nào có ${isTattoo ? "ảnh hình xăm" : "ảnh chụp"} trong phạm vi phiên/bộ lọc đã chọn.`}
                  </div>
                </div>
              </div>
            )
          ) : null}
        </div>

        {/* Naming specification alert */}
        <Alert
          type="info"
          showIcon
          icon={<InfoCircleOutlined />}
          message={
            <div className="text-xs space-y-0.5">
              <div className="font-semibold text-gray-800">
                Quy cách đóng gói file ZIP:
              </div>
              {isTattoo ? (
                <div className="text-gray-600">
                  • Xuất <b>tất cả ảnh hình xăm</b> (chưa xóa) của các công dân thỏa mãn điều kiện lọc.
                </div>
              ) : (
                <div className="text-gray-600">
                  • Chỉ lấy công dân <b>có ít nhất 1 ảnh</b> và lấy <b>ảnh chính (primary)</b>.
                </div>
              )}
              <div className="text-gray-600">
                • Nếu trùng tên file, hệ thống tự động thêm hậu tố <code>(1)</code>, <code>(2)</code>...
              </div>
            </div>
          }
          className="rounded-xl bg-blue-50/60 border-blue-200"
        />

        {/* Footer buttons */}
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
          <Button onClick={handleClose} disabled={isExporting}>
            Hủy
          </Button>
          <Button
            type="primary"
            icon={<DownloadOutlined />}
            onClick={handleDownload}
            loading={isExporting}
            disabled={
              isExporting ||
              isCalculating ||
              !countResult ||
              countResult.totalExportable === 0
            }
            className={
              isTattoo
                ? "font-semibold text-xs bg-purple-600 hover:bg-purple-700 border-purple-600 text-white"
                : "btn-army font-semibold text-xs"
            }
          >
            {isExporting
              ? "Đang nén & tải ZIP..."
              : isCalculating
              ? "Đang tính toán..."
              : countResult?.totalExportable > 0
              ? `Tải file ZIP (${countResult.totalExportable} ảnh)`
              : "Tải file ZIP (0 ảnh)"}
          </Button>
        </div>
      </div>
    </Modal>
  );
};

export default forwardRef(ExportPhotosModal);
