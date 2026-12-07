export const FIXED_DOCUMENT_GROUPS = [
  {
    groupKey: "self_cccd",
    title: "CCCD của bản thân",
    slots: [
      { category: "self_cccd_front", slotKey: "self_cccd_front", label: "Mặt trước" },
      { category: "self_cccd_back", slotKey: "self_cccd_back", label: "Mặt sau" },
    ],
  },
  {
    groupKey: "father_cccd",
    title: "CCCD của cha",
    slots: [
      { category: "father_cccd_front", slotKey: "father_cccd_front", label: "Mặt trước" },
      { category: "father_cccd_back", slotKey: "father_cccd_back", label: "Mặt sau" },
    ],
  },
  {
    groupKey: "mother_cccd",
    title: "CCCD của mẹ",
    slots: [
      { category: "mother_cccd_front", slotKey: "mother_cccd_front", label: "Mặt trước" },
      { category: "mother_cccd_back", slotKey: "mother_cccd_back", label: "Mặt sau" },
    ],
  },
  {
    groupKey: "degrees",
    title: "Bằng cấp học vấn",
    slots: [
      { category: "degree_secondary", slotKey: "degree_secondary", label: "Bằng cấp 2 (THCS)" },
      { category: "degree_highschool", slotKey: "degree_highschool", label: "Bằng cấp 3 (THPT)" },
      { category: "degree_college", slotKey: "degree_college", label: "Bằng CĐ / ĐH" },
    ],
  },
];

export const CATEGORY_LABELS = {
  self_cccd_front: "CCCD bản thân (Mặt trước)",
  self_cccd_back: "CCCD bản thân (Mặt sau)",
  father_cccd_front: "CCCD cha (Mặt trước)",
  father_cccd_back: "CCCD cha (Mặt sau)",
  mother_cccd_front: "CCCD mẹ (Mặt trước)",
  mother_cccd_back: "CCCD mẹ (Mặt sau)",
  degree_secondary: "Bằng cấp 2",
  degree_highschool: "Bằng cấp 3",
  degree_college: "Bằng CĐ / ĐH",
  degree_other: "Bằng khác",
};
