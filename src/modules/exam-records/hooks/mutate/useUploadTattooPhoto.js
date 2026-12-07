import { uploadTattooPhoto } from "../../services/index";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";

const useUploadTattooPhoto = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, file, slotIndex, label }) => {
      return await uploadTattooPhoto({ id, file, slotIndex, label });
    },
    onSuccess: (data, variables) => {
      qc.invalidateQueries(["exam-records"]);
      qc.invalidateQueries(["exam-records-summary"]);
      qc.invalidateQueries(["exam-records", variables.id]);
      toast.success("Tải ảnh hình xăm thành công");
    },
    onError: (err) => {
      toast.error(
        err?.response?.data?.message || "Tải ảnh hình xăm thất bại"
      );
    },
  });
};

export default useUploadTattooPhoto;
