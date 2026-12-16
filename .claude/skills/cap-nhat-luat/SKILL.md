---
name: cap-nhat-luat
description: Cập nhật tham số luật cho Bảng Lương AZ (lương tối thiểu vùng, mức tham chiếu/lương cơ sở, giảm trừ gia cảnh, biểu thuế, tỷ lệ BH, mức ăn ca miễn thuế, ngưỡng khấu trừ 10%) khi Nhà nước điều chỉnh.
---

# Cập nhật tham số luật

Tham số nằm ở `defSettings()` trong `src/js/core/defaults.js`. Người dùng hiện tại **đã lưu settings cũ trong localStorage**, nên đổi mặc định chỉ có tác dụng với dữ liệu mới hoặc khi bấm "Khôi phục tham số mặc định".

1. Mức thay đổi **theo thời điểm** (LTT vùng, mức tham chiếu, ăn ca, ngưỡng vãng lai): **thêm một mốc mới** vào `params` với `from: 'YYYY-MM'`. **Không sửa mốc cũ**, vì kỳ lương cũ phải tính theo luật cũ.
2. Mức không theo mốc (giảm trừ, biểu thuế, tỷ lệ BH): sửa trực tiếp. Nếu cần áp dụng theo thời điểm thì phải thiết kế lại (`P(per)` trong `engine/law.js`); hỏi người dùng trước.
3. Kiểm tra các chuỗi mô tả cứng có nhắc mức cũ:
   `grep -rn "15,5\|6,2 triệu\|730.000\|2026" src/js`. Đặc biệt `features/import/check.js` có lý do sai lệch nhắc mức cũ/mới, `features/settings.js` có chú thích luật.
4. Chạy `node tests/run.js`. Lệch là **dự kiến** ở các kỳ chịu ảnh hưởng: tóm tắt cho người dùng (ví dụ "thực lĩnh NV A kỳ 2027-02 đổi từ X → Y"), chờ đồng ý rồi `node tests/run.js --update`.
5. Nhắc người dùng: người đang dùng phần mềm cần vào tab **Tham số luật** thêm mốc mới (hoặc bấm khôi phục mặc định) thì mới có hiệu lực.
