"use server";

import { z } from "zod";

import { createAction } from "@/lib/action";

import { getFieldDetail } from "./queries";
import { RANGES, type RangeKey } from "./types";

const RANGE_KEYS = Object.keys(RANGES) as [RangeKey, ...RangeKey[]];

const FieldDetailInput = z.object({
  procedureId: z.string().min(1).max(64),
  fieldId: z.string().min(1).max(64),
  range: z.enum(RANGE_KEYS),
});

/**
 * Nạp chi tiết một ô nhập cho drawer.
 *
 * Vì sao là action chứ không nạp sẵn: drawer chỉ mở cho MỘT ô tại một thời điểm,
 * nạp trước chi tiết của mọi ô là tải thừa hàng chục truy vấn cho thứ người dùng
 * có thể không bao giờ bấm vào.
 *
 * Đây là action ĐỌC nên không `revalidatePath`. Vẫn phải parse input: server
 * action là endpoint POST công khai, client gọi thẳng được — `procedureId`/
 * `fieldId` đi vào câu truy vấn nên không được tin.
 */
export const fetchFieldDetail = createAction(FieldDetailInput, (input) =>
  getFieldDetail(input.procedureId, input.fieldId, input.range),
);
