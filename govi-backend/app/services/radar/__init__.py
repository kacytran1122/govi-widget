"""Govi Radar — "luật đi tìm người".

Đường KÉO (công dân đang ở cổng): tra hồ sơ của chính họ, chạy ba nguồn tín hiệu,
trả về thẻ. Xem docs/policy-radar-spec.md.

    vocabulary        hồ sơ  -> tập thuộc tính ĐÓNG
    predicate         đánh giá điều kiện chính sách (logic ba giá trị)
    expiry_service    tín hiệu `han_giay_to`  (không cần chính sách)
    life_event_service tín hiệu `su_kien_doi` (không cần chính sách)

Mọi hàm ở đây là HÀM THUẦN và nhận `today` tiêm vào — không gọi `date.today()`
trong thân logic, để test tất định và để chạy lại được ở một mốc thời gian bất kỳ.
"""
