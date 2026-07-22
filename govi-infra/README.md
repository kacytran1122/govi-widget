# govi-infra — hạ tầng Govi trên Google Cloud

Một VM 4 vCPU / 8GB ở Singapore chạy **Docker Swarm + nginx**, image build bằng
**Cloud Build** và đẩy lên **Artifact Registry**, deploy tự động qua **GitHub Actions**.

- **Terraform** dựng hạ tầng (VM, mạng, IP tĩnh, registry, IAM, secret).
- **Ansible** biến VM trần thành node swarm chạy được (docker, swarm, nginx, cert, script).

```
GitHub push (main)
   └─ OIDC ──► Workload Identity Federation ──► SA govi-cicd      (không có key JSON)
        ├─ gcloud builds submit ──► Cloud Build ──► Artifact Registry
        └─ ssh qua IAP ──► VM: /opt/govi/deploy.sh ──► docker stack deploy
                                                          ├─ nginx  :80/:443 (TLS)
                                                          ├─ backend :8000  (2 bản)
                                                          └─ portal  :3000  (2 bản, sau)
```

| Domain                                | Đi tới                      |
| ------------------------------------- | --------------------------- |
| `api.vietnamaichallenge-govi.team`     | backend FastAPI             |
| `portal.vietnamaichallenge-govi.team`  | portal Next.js (deploy sau) |

## Bạn cần đưa gì cho Google?

**Không cần tải file key nào cả** — đây là chủ ý, không phải thiếu sót.

- **Dựng hạ tầng (máy bạn):** dùng luôn `sydexamentor@gmail.com` đã đăng nhập sẵn.
  Chỉ cần thêm credential cho thư viện (khác với credential của lệnh `gcloud`):

  ```sh
  gcloud auth application-default login
  ```

- **GitHub Actions:** dùng **Workload Identity Federation**. GitHub tự phát một OIDC
  token cho mỗi lần chạy, GCP đổi token đó lấy quyền tạm thời. Không có
  service-account key nào nằm trong repo secrets, nên cũng không có gì để rò rỉ hay
  phải xoay vòng. Terraform in ra các giá trị cần khai — xem bước 3.

- **Bí mật thật (chuỗi Neon, khoá AI)** nằm trong **Secret Manager**, VM tự đọc lúc
  deploy. Không nằm trong terraform state, không nằm trong image.

## Vì sao dùng chung project `dailymate-499908`

Ban đầu thiết kế tạo project riêng `govi-vnaic-2026`. Tạo được, nhưng **không gắn nổi
billing**: billing account `01A868` đã chạm trần quota số project được trả tiền
(`dailymate` + `datamate` + `edua` là hết suất), Google trả `Cloud billing quota
exceeded`. Xin nâng quota mất vài ngày, nên Govi ở nhờ project `dailymate-499908`.
Mọi tài nguyên đều mang tiền tố `govi-`, mạng riêng `govi-net`, nên không lẫn với
tài nguyên Dailymate.

Muốn tách project về sau: xin nâng quota (hoặc gỡ billing khỏi một project không dùng),
rồi đổi `project_id` trong `terraform.tfvars` và `terraform apply` lại từ đầu.

## Dựng lần đầu

```sh
cd terraform
cp terraform.tfvars.example terraform.tfvars
terraform init
terraform apply

cd ..
./ansible/run.sh          # cài docker, dựng swarm, rải cấu hình
```

`run.sh` tự đọc `terraform output` nên không phải chép tay giá trị nào, và tự dựng
IAP tunnel để vào máy (port 22 không mở ra Internet).

```sh
terraform -chdir=terraform output static_ip     # ← IP đem đi trỏ DNS
```

### 1. Trỏ DNS

Tạo bốn bản ghi **A** tại nhà cung cấp domain, cùng trỏ về IP trên:

| Name     | Type | Value          |
| -------- | ---- | -------------- |
| `api`    | A    | `<static_ip>`  |
| `portal` | A    | `<static_ip>`  |
| `auth`   | A    | `<static_ip>`  |
| `obs`    | A    | `<static_ip>`  |

IP này là `google_compute_address` — tách rời vòng đời VM, xoá/tạo lại máy vẫn giữ
nguyên, không phải sửa DNS lần nữa.

### 2. Nạp bí mật

```sh
PROJECT=$(terraform -chdir=terraform output -raw project_id)

# nguyên file .env của backend (DATABASE_URL Neon, khoá AI…)
gcloud secrets versions add govi-backend-env --project "$PROJECT" \
  --data-file=../govi-backend/.env.prod
```

Backend đọc thẳng file `.env` (pydantic-settings) nên nó được mount vào `/code/.env`,
không phải liệt kê từng biến trong stack file. Thêm khoá mới = nạp lại secret, xong.

Dùng bản `.env.prod` riêng chứ đừng đẩy `.env` dev: bản chạy thật cần
`ENVIRONMENT=production` và `DEBUG=false` (bật debug ngoài Internet là hở trang `/docs`
và stack trace).

### 3. Khai biến cho GitHub

Repo `Cyra-Labs/govi-backend` → *Settings* → *Secrets and variables* → *Actions* →
tab **Variables** (là Variables, không phải Secrets — chúng không bí mật):

```sh
cd terraform
for k in GCP_PROJECT_ID GCP_WORKLOAD_IDENTITY_PROVIDER GCP_SERVICE_ACCOUNT \
         GCP_REGION GCP_ZONE API_DOMAIN; do
  gh variable set "$k" --repo Cyra-Labs/govi-backend \
    --body "$(terraform output -raw gh_var_$k)"
done
```

### 4. Deploy + xin chứng chỉ

Đẩy code lên `main` → workflow chạy. Lần đầu bước kiểm tra HTTPS sẽ **fail** vì
chứng chỉ còn là bản tự ký — đúng như thiết kế. Xin cert thật:

```sh
eval "$(terraform -chdir=terraform output -raw ssh_command)"
sudo /opt/govi/issue-cert.sh api.vietnamaichallenge-govi.team ban@email.com
```

Script tự kiểm DNS đã trỏ đúng chưa trước khi gọi Let's Encrypt, nên không đốt
rate limit vào những lần thử hỏng. Cron trên VM gia hạn hằng ngày.

## Keycloak — máy chủ định danh

Portal bắt đăng nhập, và người đăng nhập được xác thực bởi **Keycloak** chạy cùng VM
(stack `keycloak`: Keycloak 26.7 + Postgres riêng, volume `keycloak-db-data`).

**Người dùng KHÔNG bao giờ thấy giao diện Keycloak.** Portal tự vẽ form đăng nhập →
POST về `govi-backend` → backend đổi user/mật khẩu lấy token bằng Direct Access Grant.
Domain `auth.*` mở ra ngoài chỉ để (1) Terraform gọi Admin API từ máy dev và (2) vào
admin console khi cần soi realm.

Cấu hình realm nằm ở **`terraform/keycloak/` — một root module RIÊNG**, không gộp vào
`terraform/`. Lý do: provider keycloak xác thực với một máy chủ đang chạy ngay từ bước
`plan`, gộp chung thì `terraform plan` của VM/mạng/IAM sẽ đổ mỗi khi Keycloak tắt, và
luôn đổ ở lần apply đầu tiên lúc VM chưa tồn tại.

### Dựng (làm sau bước 4, khi VM đã chạy)

```sh
PROJECT=$(terraform -chdir=terraform output -raw project_id)

# 1. Bí mật của CHÍNH Keycloak (quản trị realm master + mật khẩu DB của nó).
cat > /tmp/keycloak.env <<EOF
KC_BOOTSTRAP_ADMIN_USERNAME=kcadmin
KC_BOOTSTRAP_ADMIN_PASSWORD=$(openssl rand -hex 24)
KC_DB_PASSWORD=$(openssl rand -hex 24)
EOF
gcloud secrets versions add govi-keycloak-env --project "$PROJECT" --data-file=/tmp/keycloak.env
# đọc lại để dùng ở bước 3 rồi xoá đi
cat /tmp/keycloak.env && rm /tmp/keycloak.env

# 2. Dựng Keycloak + xin cert cho auth.*
eval "$(terraform -chdir=terraform output -raw ssh_command)"
sudo /opt/govi/deploy.sh keycloak       # không truyền image — bản Keycloak ghim trong stack file
sudo /opt/govi/issue-cert.sh auth.vietnamaichallenge-govi.team ban@email.com
exit

# 3. Tạo realm / client / role / tài khoản admin
cd terraform/keycloak
export TF_VAR_keycloak_admin_username=kcadmin
export TF_VAR_keycloak_admin_password='<KC_BOOTSTRAP_ADMIN_PASSWORD ở bước 1>'
export TF_VAR_portal_client_secret="$(openssl rand -hex 32)"   # GIỮ LẠI, cần ở bước 4
terraform init && terraform apply
```

Keycloak mất ~30–60s cho lần khởi động đầu (nó tự chạy bước build vì `KC_DB=postgres`),
và có thể restart vài lần trong lúc chờ Postgres — `restart_policy` lo việc đó. Đợi
`https://auth.…/realms/govi/.well-known/openid-configuration` trả 200 rồi hãy apply.

### Nối vào backend

Bốn khoá này vào `.env` của backend rồi nạp lại secret `govi-backend-env`:

```sh
KEYCLOAK_SERVER_URL=https://auth.vietnamaichallenge-govi.team
KEYCLOAK_REALM=govi
KEYCLOAK_CLIENT_ID=govi-portal
KEYCLOAK_CLIENT_SECRET=<TF_VAR_portal_client_secret ở bước 3>
AUTH_BYPASS=false
```

`portal_client_secret` là **write-only** với Terraform (`client_secret_wo`) — nó không
nằm trong state lẫn plan file, nên Terraform KHÔNG đọc lại được. Mất thì tăng
`portal_client_secret_version` lên 1 và apply lại để xoay khoá mới.

### ⚠️ Công tắc `AUTH_BYPASS`

Cả backend lẫn portal có cờ `AUTH_BYPASS`. Bật (`true`) thì bỏ qua toàn bộ đăng nhập —
mọi route quản trị coi như có admin, portal vào thẳng dashboard. Nó tồn tại để dev
không bị chặn trong lúc Keycloak chưa dựng xong, và **phải đặt lại `false` ở cả hai
phía** khi chạy thật. Backend hét một banner WARNING mỗi lần khởi động nếu nó đang bật.

Tài khoản demo hiện là `admin` / `admin` (một môi trường duy nhất). Realm cố tình
KHÔNG đặt `password_policy` — mọi policy độ dài sẽ từ chối chính mật khẩu đó. Đổi
thì đổi trong admin console; `initial_password` của Terraform chỉ có tác dụng lúc tạo.

## Vì sao cert tự ký lúc đầu

Kinh điển con gà quả trứng: nginx không khởi động nếu thiếu file cert, mà certbot
cần nginx đang chạy để trả lời thử thách HTTP-01. Cắt vòng lặp bằng cách Ansible
sinh sẵn cert tự ký ở `/opt/govi/certs/<domain>/` — nginx luôn lên được,
`issue-cert.sh` ghi đè bằng cert thật sau. Đó cũng là lý do nginx đọc cert ở
`/etc/nginx/certs` chứ không đọc thẳng thư mục của certbot.

## Việc thường ngày

```sh
# đổi cấu hình VM (nginx.conf, stack.yml, deploy.sh…) sau khi sửa file trong ansible/
./ansible/run.sh
./ansible/run.sh --check    # xem trước, không đổi gì

# vào VM
eval "$(terraform -chdir=terraform output -raw ssh_command)"

sudo docker service ls                      # trạng thái các service
sudo docker service logs -f govi_backend    # log backend
sudo docker service logs -f govi_nginx      # log nginx
sudo docker service rollback govi_backend   # quay về bản trước

# deploy tay một image cụ thể
sudo /opt/govi/deploy.sh backend asia-southeast1-docker.pkg.dev/<proj>/govi/backend:<sha>
```

## Thêm portal sau

Portal đã có sẵn chỗ: stack riêng `stack-portal.yml`, secret `govi-portal-env`,
server block nginx, domain, và ô trong Artifact Registry. Còn thiếu đúng ba thứ:

1. `Dockerfile` cho `govi-portal` (đặt `output: "standalone"` trong `next.config.ts`
   cho image nhẹ).
2. Copy `.github/workflows/deploy.yml` của backend, đổi `backend` → `portal`.
3. Đẩy repo `govi-portal` lên GitHub và khai cùng bộ Variables — repo này đã nằm sẵn
   trong `github_repos` của terraform nên WIF đã cho phép.

## Cấu trúc

```
govi-infra/
├── terraform/              hạ tầng
│   ├── project.tf          bật API trên project có sẵn
│   ├── network.tf          VPC, firewall, IP tĩnh  ← static_ip ở đây
│   ├── compute.tf          VM 4CPU/8GB (máy trần — Ansible lo phần còn lại)
│   ├── iam.tf              SA của VM + SA của CI + Workload Identity Federation
│   ├── artifact_registry.tf, secrets.tf, outputs.tf, variables.tf
│   └── terraform.tfvars.example
├── ansible/
│   ├── run.sh              đọc terraform output → dựng inventory qua IAP → chạy playbook
│   ├── site.yml            docker, swarm, mạng overlay, cấu hình, cert tự ký, cron
│   ├── files/              stack.yml, stack-portal.yml, stack-keycloak.yml,
│   │                       govi.conf.template, deploy.sh, issue-cert.sh, renew-cert.sh
│   └── templates/env.j2
├── signoz/
│   ├── casting.yaml        ★ NGUỒN SỰ THẬT của SigNoz — sửa ở đây
│   └── pours/              manifest do `foundryctl forge` SINH RA — đừng sửa tay
└── README.md
```

## SigNoz — quan trắc (trace / log / metric)

`https://obs.vietnamaichallenge-govi.team`, stack `signoz`, chạy cùng VM. Backend bắn
telemetry bằng OpenTelemetry auto-instrument (không có code quan trắc trong app — xem
`CLAUDE.md §Quan trắc`).

SigNoz **đã bỏ** các file docker-compose/swarm dựng sẵn; manifest giờ do `foundryctl`
sinh từ `signoz/casting.yaml`. Vòng đời sửa đổi:

```sh
# 1. Cài foundryctl (một lần)
curl -fsSL https://signoz.io/foundry.sh | bash

# 2. Sửa signoz/casting.yaml rồi sinh lại manifest
cd signoz && foundryctl forge -f casting.yaml -p ./pours
less pours/deployment/compose.yaml   # ĐỌC — đây là thứ sắp chạy trên production
                                     # (govi-infra/ bị gitignore nên không có `git diff`)

# 3. Rải lên VM rồi deploy
cd .. && ./ansible/run.sh
gcloud compute ssh govi-prod --zone asia-southeast1-a --project dailymate-499908 \
  --tunnel-through-iap --command 'sudo /opt/govi/deploy.sh signoz'
```

Cố ý KHÔNG dùng `foundryctl cast` (nó tự `docker stack deploy` từ máy dev) — trạng thái
VM do Ansible sở hữu, giữ đúng quy ước "đừng sửa tay trên máy".

### Ba chỗ khác manifest gốc của SigNoz — đừng gỡ

1. **Bỏ publish cổng 4317/4318/8080.** Swarm publish là bind ra mọi interface của host,
   mà bản self-hosted **không có ingestion key** — để nguyên là `35.198.207.76:4317` mở
   toang cho cả Internet ghi vào ClickHouse. Backend đi qua overlay `govi-net`.
2. **Trần RAM.** Manifest gốc không có một dòng `resources` nào, và ClickHouse mặc định
   giành ~90% RAM *của cả máy*. Trên VM dùng chung đó là cách chắc chắn nhất để làm sập
   thứ đang phục vụ người dân.
3. **Ghim phiên bản ở `image:` (KHÔNG phải `version:`).** Khai `version:` được ghi vào
   lock nhưng compose vẫn để `:latest` mà không báo lỗi — mỗi lần deploy thành một lần
   nâng cấp không ai duyệt.

### Bí mật

Secret `govi-signoz-env` chứa đúng một dòng `SIGNOZ_ROOT_PASSWORD='...'`. Tài khoản
quản trị được tạo sẵn lúc khởi động đầu — **bắt buộc**, vì SigNoz mở màn hình đăng ký
công khai và *ai đăng ký trước thì thành admin*.

⚠️ Mật khẩu phải ≥12 ký tự và đủ **hoa + thường + số + ký tự đặc biệt**. Thiếu một loại
là SigNoz chết lúc khởi động với đúng một dòng `failed to validate config "user"` —
không hề nhắc chữ "password". Đừng dùng `openssl rand -base64 | tr -d '/+='`: chính lệnh
`tr` đó xoá sạch ký tự đặc biệt.

```sh
gcloud secrets versions access latest --secret=govi-signoz-env --project dailymate-499908
```

## Chi phí ước tính

| Khoản                    | / tháng   |
| ------------------------ | --------- |
| VM e2-custom-4-8192      | ~$99      |
| Đĩa pd-balanced 50GB     | ~$5       |
| IP tĩnh (đang gắn VM)    | ~$3       |
| Artifact Registry, build | ~$2       |
| **Tổng**                 | **~$109** |

Cloud Build có 2.500 phút build miễn phí mỗi tháng — mức dùng của đội không chạm trần.
Hết cuộc thi thì `terraform destroy` xoá sạch tài nguyên Govi (API vẫn để bật vì
project còn dùng cho việc khác).

## Bảo mật đã cài sẵn

- Port 22 **không mở ra Internet** — SSH chỉ qua IAP tunnel, quyền do IAM quyết định.
- GitHub Actions **không có key dài hạn**; WIF còn khoá cứng theo đúng tên repo, nên
  repo lạ có OIDC token cũng không đổi được quyền.
- `.dockerignore` của backend loại `.env` — nếu không, `COPY . .` sẽ nướng chuỗi
  kết nối Neon và khoá AI thẳng vào image.
- SA của VM chỉ có quyền **đọc** registry và **đọc** secret, không có quyền ghi.
