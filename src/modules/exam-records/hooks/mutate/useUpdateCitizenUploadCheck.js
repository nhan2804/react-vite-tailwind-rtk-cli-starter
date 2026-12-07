import { updateCitizenUploadCheck } from "../../services/index";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";

const useUpdateCitizenUploadCheck = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, checked }) => {
      return await updateCitizenUploadCheck({ id, checked });
    },
    onSuccess: (data, variables) => {
      qc.invalidateQueries(["exam-records"]);
      qc.invalidateQueries(["exam-records-summary"]);
      qc.invalidateQueries(["exam-records", variables.id]);
      toast.success(
        variables.checked
          ? "Đã đánh dấu kiểm tra hồ sơ thanh niên tải lên"
          : "Đã bỏ đánh dấu kiểm tra hồ sơ"
      );
    },
    onError: (err) => {
      toast.error(
        err?.response?.data?.message || "Cập nhật trạng thái kiểm tra thất bại"
      );
    },
  });
};

export default useUpdateCitizenUploadCheck;
