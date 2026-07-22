import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),

  /**
   * Ranh giới UI: chỉ `components/ui/**` và provider antd được chạm vào "antd".
   * Chỗ khác import từ "@/components/ui" — để đổi/tinh chỉnh component chỉ phải
   * sửa một nơi. Xem `components/ui/index.ts`.
   */
  {
    files: ["**/*.{ts,tsx}"],
    ignores: ["components/ui/**", "components/providers/**", "lib/theme.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "antd",
              message:
                'Import từ "@/components/ui" thay vì "antd" trực tiếp. Cần component chưa có? Thêm re-export vào components/ui/index.ts.',
            },
          ],
          patterns: [
            {
              group: ["antd/*"],
              message: 'Import từ "@/components/ui" thay vì "antd/*" trực tiếp.',
            },
          ],
        },
      ],
    },
  },
]);

export default eslintConfig;
