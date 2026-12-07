import stringifyUrl from "@helper/stringifyUrl";
import axios from "axios";

export const getExamRecord = async (query) => {
  const { data } = await axios.get(
    stringifyUrl({ url: `exam-records`, query })
  );
  return data;
};

export const showExamRecord = async (id) => {
  const { data } = await axios.get(`exam-records/${id}`);
  return data;
};

export const createExamRecord = async (input) => {
  const { data } = await axios.post(`exam-records`, input);
  return data;
};

export const createBulkExamRecord = async (input) => {
  const { data } = await axios.post(`exam-records/bulk/create`, input);
  return data;
};

export const updateExamRecord = async (id, input) => {
  const { data } = await axios.patch(`exam-records/${id}`, input);
  return data;
};

export const deleteExamRecord = async (id) => {
  const { data } = await axios.delete(`exam-records/${id}`);
  return data;
};

export const deleteBulkExamRecord = async (input) => {
  const { data } = await axios.delete(`exam-records/bulk/delete`, { data: { ids: input } });
  return data;
};

export const getExamRecordSummary = async (query) => {
  const { data } = await axios.get(
    stringifyUrl({ url: `exam-records/summary`, query })
  );
  return data;
};

export const updateAttendance = async ({ id, arrived, atStation }) => {
  const payload = {};
  if (typeof arrived === "boolean") payload.arrived = arrived;
  if (typeof atStation === "boolean") payload.atStation = atStation;
  const { data } = await axios.patch(`exam-records/${id}/attendance`, payload);
  return data;
};

export const updateCitizenUploadCheck = async ({ id, checked }) => {
  const { data } = await axios.patch(`exam-records/${id}/citizen-upload-check`, {
    checked,
  });
  return data;
};

export const setPrimaryCitizenDocumentAdmin = async ({ id, photoId }) => {
  const { data } = await axios.patch(
    `exam-records/${id}/citizen-documents/${photoId}/primary`
  );
  return data;
};

// --- PUBLIC CITIZEN SELF-UPLOAD SERVICES ---

export const lookupCitizenSelfUpload = async (cccd) => {
  const { data } = await axios.get(
    stringifyUrl({ url: `exam-records/self-upload/lookup`, query: { cccd } })
  );
  return data;
};

export const uploadCitizenDocumentPublic = async ({
  recordId,
  file,
  cccd,
  category,
  slotKey,
  customLabel,
}) => {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("cccd", cccd);
  formData.append("category", category);
  if (slotKey) formData.append("slotKey", slotKey);
  if (customLabel) formData.append("customLabel", customLabel);

  const { data } = await axios.post(
    `exam-records/self-upload/${recordId}/photos`,
    formData,
    {
      headers: { "Content-Type": "multipart/form-data" },
    }
  );
  return data;
};

export const setPrimaryCitizenDocumentPublic = async ({
  recordId,
  photoId,
  cccd,
}) => {
  const { data } = await axios.patch(
    `exam-records/self-upload/${recordId}/photos/${photoId}/primary`,
    { cccd }
  );
  return data;
};

export const updateCitizenSlotLabelPublic = async ({
  recordId,
  cccd,
  slotKey,
  customLabel,
}) => {
  const { data } = await axios.patch(
    `exam-records/self-upload/${recordId}/slot-label`,
    { cccd, slotKey, customLabel }
  );
  return data;
};

export const updateCitizenSelfNotePublic = async ({
  recordId,
  cccd,
  citizenNote,
}) => {
  const { data } = await axios.patch(
    `exam-records/self-upload/${recordId}/note`,
    { cccd, citizenNote }
  );
  return data;
};

export const updateNote = async ({ id, note }) => {
  const { data } = await axios.patch(`exam-records/${id}/note`, { note });
  return data;
};

export const updateHealthExam = async ({ id, ...payload }) => {
  const { data } = await axios.patch(`exam-records/${id}/health-exam`, payload);
  return data;
};

export const uploadPhoto = async ({ id, file }) => {
  const formData = new FormData();
  formData.append("file", file);
  const { data } = await axios.post(`exam-records/${id}/photos`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
};

export const setPrimaryPhoto = async ({ id, photoId }) => {
  const { data } = await axios.patch(`exam-records/${id}/photos/${photoId}/primary`);
  return data;
};

export const deletePhoto = async ({ id, photoId }) => {
  const { data } = await axios.delete(`exam-records/${id}/photos/${photoId}`);
  return data;
};

export const uploadTattooPhoto = async ({ id, file, slotIndex, label }) => {
  const formData = new FormData();
  formData.append("file", file);
  if (slotIndex !== undefined && slotIndex !== null) {
    formData.append("slotIndex", String(slotIndex));
  }
  if (label) {
    formData.append("label", label);
  }
  const { data } = await axios.post(`exam-records/${id}/tattoo-photos`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
};

export const deleteTattooPhoto = async ({ id, photoId }) => {
  const { data } = await axios.delete(
    `exam-records/${id}/tattoo-photos/${photoId}`
  );
  return data;
};

export const restorePhoto = async ({ id, photoId }) => {
  const { data } = await axios.post(`exam-records/${id}/photos/${photoId}/restore`);
  return data;
};

export const getDeletedPhotos = async (sessionId) => {
  const { data } = await axios.get(
    stringifyUrl({ url: `exam-records/photos/deleted`, query: { sessionId } })
  );
  return data;
};

export const exportHealthExamExcel = async (query) => {
  const response = await axios.get(
    stringifyUrl({ url: `exam-records/export-health-exam`, query }),
    { responseType: "blob" }
  );
  return response.data;
};

export const countExportPhotos = async (payload) => {
  const { data } = await axios.post(`exam-records/count-export-photos`, payload);
  return data;
};

export const exportPhotosZip = async (payload) => {
  const response = await axios.post(
    `exam-records/export-photos-zip`,
    payload,
    { responseType: "blob" }
  );
  return response.data;
};
