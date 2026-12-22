# Kho Dữ Liệu Học Tiếng Anh Local (2 Lộ Trình)

Thư mục này chứa bộ dữ liệu mẫu đã được lọc và chuẩn hóa theo 2 nhóm người học tách biệt:

## 1. Cấu trúc thư mục

- [data/worker/roadmap.json](file:///t:/Learing%20english/data/worker/roadmap.json): Lộ trình cấp tốc 3–5 tháng cho **người đi làm mất gốc** (4 chặng, từ A1 đến B1 thực dụng công sở).
- [data/worker/unit-01-daily-work.json](file:///t:/Learing%20english/data/worker/unit-01-daily-work.json): Bài mẫu **Unit 1** (12 từ vựng công sở cốt lõi + Hiện tại đơn vs Hiện tại tiếp diễn kèm lỗi hay sai + 2 hội thoại Shadowing/Roleplay + 5 câu thực hành).
- [data/thpt/roadmap.json](file:///t:/Learing%20english/data/thpt/roadmap.json): Lộ trình 4 Level nâng dần kiến thức cho **học sinh cấp 3** hướng tới **8+ Tốt nghiệp THPT** (bám chuẩn 40 câu / 50 phút của GDPT 2018).
- [data/thpt/sample-level-3-8plus.json](file:///t:/Learing%20english/data/thpt/sample-level-3-8plus.json): Bài mẫu **Level 3 (8.0–8.5+)** chủ đề *Sống Xanh & AI* (từ vựng/collocations B1–B2 + rút gọn mệnh đề quan hệ + bài tập Đọc điền Thông báo, Sắp xếp đoạn văn, Đọc hiểu có trích dẫn bằng chứng).
- [scripts/generate_audio.py](file:///t:/Learing%20english/scripts/generate_audio.py): Script tạo file `.mp3` offline bằng `edge-tts` từ chính các file JSON trên.

## 2. Tạo audio phát âm offline (tùy chọn)

```powershell
pip install edge-tts
python scripts/generate_audio.py
```

Audio sẽ được lưu vào `public/audio/worker/u01/` để web local phát offline hoàn toàn.
