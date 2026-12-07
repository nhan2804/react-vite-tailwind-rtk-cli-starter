import { deleteTattooPhoto } from "../../services/index";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";

const useDeleteTattooPhoto = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, photoId }) => {
      return await deleteTattooPhoto({ id, photoId });
    },
    onSuccess: (data, variables) => {
      qc.invalidateQueries(["exam-records"]);
      qc.invalidateQueries(["exam-records-summary"]);
      qc.invalidateQueries(["exam-records", variables.id]);
      toast.success("Đã xóa ảnh hình xăm");
    },
    onError: (err) => {
      toast.error(
        err?.response?.data?.message || "Xóa ảnh hình xăm thất bại"
      );
    },
  });
};

export default useDeleteTattooPhoto;
