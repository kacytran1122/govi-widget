"use client";

import { useMemo } from "react";

import {
  Alert,
  Button,
  CodeArea,
  Flex,
  Input,
  InputNumber,
  Segmented,
  Select,
  Tooltip,
  Typography,
} from "@/components/ui";
import { IconAdd, IconArrowRight, IconRemove } from "@/components/ui/icons";
import { brand, radius, typo } from "@/lib/theme";

import {
  COMBINATOR_LABELS,
  COMBINATOR_SHORT,
  type AttributeInfo,
  type Combinator,
  type Condition,
  type Vocabulary,
} from "./schema";

const { Text } = Typography;

const LEAF_OPS = new Set([
  "eq",
  "ne",
  "in",
  "gt",
  "gte",
  "lt",
  "lte",
  "between",
  "contains",
  "count_gte",
  "has",
]);
const META_KEYS = new Set(["because", "citation"]);

/**
 * ─── BỘ CHỌN ĐIỀU KIỆN THỤ HƯỞNG ────────────────────────────────────────────
 *
 * Người dùng màn này là cán bộ pháp chế, KHÔNG phải lập trình viên — nên tuyệt
 * đối không bắt gõ JSON. Mỗi điều kiện là ba ô: thuộc tính → toán tử → giá trị,
 * cộng một câu giải thích sẽ hiện trên thẻ của người dân.
 *
 * Danh sách thuộc tính và toán tử hợp lệ lấy từ backend (`/radar/vocabulary`),
 * nên không bao giờ chọn được "lớn hơn" cho một ô chữ.
 *
 * HẠN CHẾ CÓ CHỦ Ý: bộ chọn này chỉ dựng được cây MỘT TẦNG (`all`/`any` của các
 * điều kiện lá) — đủ cho hầu hết chính sách thực tế. Gặp cây lồng nhiều tầng (vd
 * do AI trích ra), nó KHÔNG cố sửa mà chuyển sang chế độ chỉ-đọc và báo rõ. Thà
 * bắt sửa bằng tay còn hơn âm thầm làm sai điều kiện pháp lý.
 *
 * TRÌNH BÀY: mỗi điều kiện là một khối nền chìm có SỐ THỨ TỰ, không phải một
 * `Card` lồng trong `Card` — hệ thiết kế của portal chỉ có MỘT tầng khung
 * (`SectionCard`). Đánh số để người duyệt đối chiếu được với căn cứ pháp lý
 * ("điều kiện 2 ↔ Điều 5 khoản 2").
 */

type Parsed = { combinator: Combinator; conditions: Condition[] };

function parseLeaf(node: unknown): Condition | null {
  if (!node || typeof node !== "object" || Array.isArray(node)) return null;
  const obj = node as Record<string, unknown>;
  const ops = Object.keys(obj).filter((k) => !META_KEYS.has(k));
  if (ops.length !== 1) return null;

  const op = ops[0];
  if (!LEAF_OPS.has(op)) return null;
  const because = typeof obj.because === "string" ? obj.because : "";

  if (op === "has") {
    return typeof obj.has === "string" ? { attr: obj.has, op, values: [], because } : null;
  }

  const operand = obj[op];
  if (!Array.isArray(operand) || typeof operand[0] !== "string") return null;
  const rest = operand.slice(1);

  // `in` nhận một mảng giá trị; các toán tử khác nhận giá trị rời.
  const values = op === "in" && Array.isArray(rest[0]) ? rest[0] : rest;
  return { attr: operand[0], op, values: values as (string | number)[], because };
}

export function parsePredicate(node: unknown): Parsed | null {
  if (!node || typeof node !== "object") return { combinator: "all", conditions: [] };
  const obj = node as Record<string, unknown>;
  const ops = Object.keys(obj).filter((k) => !META_KEYS.has(k));
  if (ops.length === 0) return { combinator: "all", conditions: [] };
  if (ops.length !== 1) return null;

  const op = ops[0];
  if (op === "all" || op === "any") {
    const children = obj[op];
    if (!Array.isArray(children)) return null;
    const conditions = children.map(parseLeaf);
    if (conditions.some((c) => c === null)) return null;
    return { combinator: op, conditions: conditions as Condition[] };
  }

  const leaf = parseLeaf(obj);
  return leaf ? { combinator: "all", conditions: [leaf] } : null;
}

function buildLeaf(c: Condition, attr?: AttributeInfo): Record<string, unknown> {
  const because = c.because.trim();
  const meta = because ? { because } : {};

  if (c.op === "has") return { has: c.attr, ...meta };

  const cast = (v: string | number) => {
    if (attr?.kind === "number" || c.op === "count_gte") return Number(v);
    if (attr?.kind === "bool") return v === "true";
    return v;
  };

  if (c.op === "in") return { in: [c.attr, c.values.map(cast)], ...meta };
  if (c.op === "between") return { between: [c.attr, cast(c.values[0]), cast(c.values[1])], ...meta };
  return { [c.op]: [c.attr, cast(c.values[0])], ...meta };
}

export function buildPredicate(parsed: Parsed, byName: Map<string, AttributeInfo>) {
  return {
    [parsed.combinator]: parsed.conditions.map((c) => buildLeaf(c, byName.get(c.attr))),
  };
}

type Props = {
  vocabulary: Vocabulary;
  value?: Record<string, unknown>;
  onChange?: (value: Record<string, unknown>) => void;
};

export function PredicateBuilder({ vocabulary, value, onChange }: Props) {
  const byName = useMemo(
    () => new Map(vocabulary.attributes.map((a) => [a.name, a])),
    [vocabulary],
  );
  const opLabel = useMemo(
    () => new Map(vocabulary.operators.map((o) => [o.op, o.label])),
    [vocabulary],
  );

  const parsed = useMemo(() => parsePredicate(value), [value]);

  const emit = (next: Parsed) => onChange?.(buildPredicate(next, byName));

  if (parsed === null) {
    return (
      <Flex vertical gap={12}>
        <Alert
          type="warning"
          showIcon
          title="Điều kiện có cấu trúc lồng nhiều tầng"
          description={
            "Bộ chọn chỉ dựng được một tầng nên tạm chuyển sang chỉ-đọc, để không " +
            "âm thầm làm sai điều kiện pháp lý. Hãy sửa trực tiếp ở backend, hoặc " +
            "viết lại thành một tầng rồi quay lại đây."
          }
        />
        <CodeArea readOnly value={JSON.stringify(value, null, 2)} />
      </Flex>
    );
  }

  const { combinator, conditions } = parsed;
  const lockedUsed = conditions
    .map((c) => byName.get(c.attr))
    .filter((a): a is AttributeInfo => a?.sensitivity === "locked");

  const update = (i: number, patch: Partial<Condition>) => {
    const next = conditions.map((c, idx) => (idx === i ? { ...c, ...patch } : c));
    emit({ combinator, conditions: next });
  };

  return (
    <Flex vertical gap={16}>
      {/* Segmented thay cho Select: hai lựa chọn thì phải thấy CẢ HAI cùng lúc —
          "tất cả" hay "một trong" đổi nghĩa pháp lý của cả khối điều kiện, mà
          Select thì giấu mất phương án còn lại sau một cú bấm. */}
      <Flex vertical gap={6} align="flex-start">
        <Segmented<Combinator>
          value={combinator}
          onChange={(v) => emit({ combinator: v, conditions })}
          options={(["all", "any"] as Combinator[]).map((k) => ({
            value: k,
            label: COMBINATOR_SHORT[k],
          }))}
        />
        <Text style={{ ...typo.caption, color: brand.inkMuted }}>
          {COMBINATOR_LABELS[combinator]}
        </Text>
      </Flex>

      {lockedUsed.length > 0 && (
        <Alert
          type="error"
          showIcon
          title="Điều kiện chạm thuộc tính nhạy cảm"
          description={
            `Đang dùng: ${lockedUsed.map((a) => a.label).join(", ")}. Chính sách này ` +
            "phải đặt mức nhạy cảm 'Nhạy cảm', nêu cơ sở pháp lý cho phép phân biệt, " +
            "và cần HAI người duyệt khác nhau mới xuất bản được."
          }
        />
      )}

      {conditions.length === 0 ? (
        <Alert
          type="warning"
          showIcon
          title="Chưa có điều kiện nào"
          description="Điều kiện rỗng sẽ khớp MỌI công dân nên backend từ chối xuất bản."
        />
      ) : (
        <Flex vertical gap={12}>
          {conditions.map((c, i) => {
            const attr = byName.get(c.attr);
            const ops = attr?.operators ?? [];
            const locked = attr?.sensitivity === "locked";

            return (
              <Flex
                key={i}
                vertical
                gap={10}
                style={{
                  background: brand.sunken,
                  borderRadius: radius.card,
                  // Vạch đỏ bên trái cho điều kiện nhạy cảm — thấy ngay từ xa,
                  // không phải đọc hết mới biết khối nào cần hai người duyệt.
                  borderLeft: `3px solid ${locked ? brand.danger : "transparent"}`,
                  padding: "14px 16px",
                }}
              >
                <Flex align="center" justify="space-between" gap={12}>
                  <Text style={{ ...typo.caption, color: brand.inkMuted }}>
                    Điều kiện {i + 1}
                  </Text>
                  <Tooltip title="Xoá điều kiện này">
                    <Button
                      danger
                      type="text"
                      size="small"
                      aria-label={`Xoá điều kiện ${i + 1}`}
                      icon={<IconRemove />}
                      onClick={() =>
                        emit({ combinator, conditions: conditions.filter((_, idx) => idx !== i) })
                      }
                    />
                  </Tooltip>
                </Flex>

                <Flex wrap gap={8} align="center">
                  <Select
                    showSearch
                    placeholder="Chọn thuộc tính"
                    style={{ flex: "1 1 240px", minWidth: 200 }}
                    value={c.attr || undefined}
                    onChange={(name: string) => {
                      const next = byName.get(name);
                      // Đổi thuộc tính có thể làm toán tử cũ không còn hợp lệ.
                      const op = next?.operators.includes(c.op)
                        ? c.op
                        : (next?.operators[0] ?? "eq");
                      update(i, { attr: name, op, values: [] });
                    }}
                    options={vocabulary.attributes.map((a) => ({
                      value: a.name,
                      label: a.sensitivity === "locked" ? `⚠️ ${a.label}` : a.label,
                    }))}
                  />

                  <Select
                    style={{ flex: "0 1 180px", minWidth: 150 }}
                    value={ops.includes(c.op) ? c.op : undefined}
                    placeholder="Điều kiện"
                    disabled={!attr}
                    onChange={(op: string) => update(i, { op, values: [] })}
                    options={ops.map((op) => ({ value: op, label: opLabel.get(op) ?? op }))}
                  />

                  <ValueInput
                    attr={attr}
                    op={c.op}
                    values={c.values}
                    onChange={(values) => update(i, { values })}
                  />
                </Flex>

                <Input
                  placeholder='Vì sao bạn thấy thẻ này - vd "bạn đang có hộ kinh doanh"'
                  value={c.because}
                  onChange={(e) => update(i, { because: e.target.value })}
                />

                {attr?.note && (
                  <Text style={{ ...typo.caption, color: brand.warning }}>{attr.note}</Text>
                )}
              </Flex>
            );
          })}
        </Flex>
      )}

      <Button
        type="dashed"
        block
        icon={<IconAdd />}
        onClick={() =>
          emit({
            combinator,
            conditions: [...conditions, { attr: "", op: "eq", values: [], because: "" }],
          })
        }
      >
        Thêm điều kiện
      </Button>
    </Flex>
  );
}

function ValueInput({
  attr,
  op,
  values,
  onChange,
}: {
  attr?: AttributeInfo;
  op: string;
  values: (string | number)[];
  onChange: (v: (string | number)[]) => void;
}) {
  // `has` là "có dữ liệu hay không" — tự nó đã đủ nghĩa, không cần giá trị.
  if (!attr || op === "has") return null;

  if (op === "between") {
    return (
      <Flex gap={8} align="center" style={{ flex: "1 1 220px" }}>
        <InputNumber
          style={{ flex: 1 }}
          placeholder="từ"
          value={values[0] as number}
          onChange={(v) => onChange([v ?? 0, values[1] ?? 0])}
        />
        <Text style={{ ...typo.body, color: brand.inkMuted }}>
          <IconArrowRight />
        </Text>
        <InputNumber
          style={{ flex: 1 }}
          placeholder="đến"
          value={values[1] as number}
          onChange={(v) => onChange([values[0] ?? 0, v ?? 0])}
        />
      </Flex>
    );
  }

  if (op === "in") {
    return (
      <Select
        mode="tags"
        style={{ flex: "1 1 240px", minWidth: 200 }}
        placeholder="Gõ rồi Enter để thêm giá trị"
        value={values as string[]}
        onChange={(v: string[]) => onChange(v)}
      />
    );
  }

  if (attr.kind === "number" || op === "count_gte") {
    return (
      <InputNumber
        style={{ flex: "0 1 140px", minWidth: 120 }}
        value={values[0] as number}
        onChange={(v) => onChange([v ?? 0])}
      />
    );
  }

  if (attr.kind === "bool") {
    return (
      <Select
        style={{ flex: "0 1 140px", minWidth: 120 }}
        value={values[0] as string}
        onChange={(v: string) => onChange([v])}
        options={[
          { value: "true", label: "Có" },
          { value: "false", label: "Không" },
        ]}
      />
    );
  }

  return (
    <Input
      style={{ flex: "1 1 200px", minWidth: 160 }}
      placeholder="Giá trị"
      value={values[0] as string}
      onChange={(e) => onChange([e.target.value])}
    />
  );
}
