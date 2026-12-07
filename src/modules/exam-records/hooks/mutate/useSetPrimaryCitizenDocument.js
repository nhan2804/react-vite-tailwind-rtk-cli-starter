import { setPrimaryCitizenDocumentAdmin } from "../../services/index";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";

const useSetPrimaryCitizenDocument = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, photoId }) => {
      return await setPrimaryCitizenDocumentAdmin({ id, photoId });
    },
    onSuccess: (data, variables) => {
      qc.invalidateQueries(["exam-records"]);
      qc.invalidateQueries(["exam-records", variables.id]);
      toast.success("Đã đặt làm ảnh chính cho mục này");
    },
    onError: (err) => {
      toast.error(
        err?.response?.data?.message || "Đặt ảnh chính thất bại"
      );
    },
  });
};

export default useSetPrimaryCitizenDocument;
