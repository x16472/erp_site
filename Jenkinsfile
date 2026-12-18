pipeline {
    // 此 agent 必須在 OMV（10.10.0.4）上，操作目前網站使用的 Docker daemon。
    agent { label 'linux-docker' }

    options {
        skipDefaultCheckout(true)
        disableConcurrentBuilds()
        timeout(time: 120, unit: 'MINUTES')
        buildDiscarder(logRotator(numToKeepStr: '20'))
    }

    parameters {
        // 沿用既有部署目錄與 project，避免換到新的資料目錄或照片 volume。
        // 保存上次填入的值作為後續 SCM 自動觸發的預設值，首次未知時留空。
        string(name: 'OMV_DEPLOY_DIR', defaultValue: params.OMV_DEPLOY_DIR ?: '', description: 'OMV 現有 Compose 專案的絕對路徑；Jenkins agent 需以相同路徑存取')
        string(name: 'OMV_COMPOSE_PROJECT', defaultValue: params.OMV_COMPOSE_PROJECT ?: '', description: '現有 ERP_Site 的 com.docker.compose.project 標籤值')
    }

    triggers {
        // 約每五分鐘查詢 GitHub；只有 SCM 有新提交才觸發建置，不需要公開 Jenkins。
        pollSCM('H/5 * * * *')
    }

    stages {
        stage('Checkout') {
            steps {
                script {
                    // Job 使用 Pipeline script from SCM：
                    // https://github.com/x16472/erp_site.git，分支 */main，Script Path 為 Jenkinsfile。
                    // 私有儲存庫憑證在 Job 的 SCM 設定，不將 token 寫入此檔案。
                    def checkoutInfo = checkout scm
                    def branch = env.BRANCH_NAME ?: checkoutInfo.GIT_BRANCH
                    if (!(branch in ['main', 'origin/main', 'refs/heads/main', 'refs/remotes/origin/main'])) {
                        error('此正式部署流程只接受 main 分支，請檢查 Job 的 SCM 設定。')
                    }
                    if (!(checkoutInfo.GIT_COMMIT ==~ /[0-9a-f]{40}/)) {
                        error('SCM 未回傳有效的 Git commit，停止建置。')
                    }
                    env.OMV_DEPLOY_DIR = params.OMV_DEPLOY_DIR.trim()
                    env.OMV_COMPOSE_PROJECT = params.OMV_COMPOSE_PROJECT.trim()
                    env.ERP_IMAGE = "erp-site:ci-${env.BUILD_NUMBER}-${checkoutInfo.GIT_COMMIT}"
                    env.ERP_RELEASE = "${env.BUILD_NUMBER}-${checkoutInfo.GIT_COMMIT}"
                }
            }
        }

        stage('Check OMV deployment') {
            steps {
                sh '''#!/bin/sh
                    set -eu

                    case "$OMV_DEPLOY_DIR" in
                        /*) ;;
                        *) echo '請填寫 OMV_DEPLOY_DIR，使用既有部署目錄的絕對路徑。' >&2; exit 1 ;;
                    esac
                    case "$OMV_COMPOSE_PROJECT" in
                        ''|[!a-z0-9]*|*[!a-z0-9_-]*) echo '請填寫有效的既有 OMV_COMPOSE_PROJECT。' >&2; exit 1 ;;
                    esac
                    # 實際掛載來源必須與 Docker 主機一致，不能使用 Jenkins 工作區代替。
                    OMV_DEPLOY_DIR=$(cd "$OMV_DEPLOY_DIR" && pwd -P)
                    test -r "$OMV_DEPLOY_DIR/.env" || { echo '無法讀取既有部署的 .env。' >&2; exit 1; }
                    test -d "$OMV_DEPLOY_DIR/database" || { echo '找不到既有部署的 database 目錄。' >&2; exit 1; }
                    test -w "$OMV_DEPLOY_DIR/database" || { echo 'Jenkins 無法寫入 SQLite 所在的 database 目錄。' >&2; exit 1; }
                    for seed in SeedEmployees.sql SeedOperationCategories.sql; do
                        test -r "$OMV_DEPLOY_DIR/database/$seed" || { echo '部署目錄缺少啟動所需的種子 SQL。' >&2; exit 1; }
                    done
                    test -w "$OMV_DEPLOY_DIR" || { echo 'Jenkins 無法寫入部署目錄的發布紀錄。' >&2; exit 1; }
                    test "$(docker info --format '{{.OSType}}')" = linux
                    case "$(docker info --format '{{.Architecture}}')" in
                        x86_64|amd64) ;;
                        *) echo '目前映像僅支援 linux/amd64。' >&2; exit 1 ;;
                    esac
                    docker compose version
                    # 檢查實際容器，避免誤連其他 Docker daemon 或建立另一組 Compose 資源。
                    test "$(docker inspect --format '{{index .Config.Labels "com.docker.compose.project"}}' ERP_Site)" = "$OMV_COMPOSE_PROJECT" \
                        || { echo 'ERP_Site 的 Compose project 與參數不符。' >&2; exit 1; }
                    test "$(docker inspect --format '{{index .Config.Labels "com.docker.compose.service"}}' ERP_Site)" = erp_service \
                        || { echo 'ERP_Site 不是預期的 erp_service 服務。' >&2; exit 1; }
                    docker inspect --format '{{.Id}}' ERP_Site > previous-container-id.txt
                    docker inspect --format '{{.Image}}' ERP_Site > previous-image-id.txt
                    # 只驗證配置；不把含帳密的 .env 當作 Compose 插值來源或印出展開結果。
                    CLOUDFLARED_TOKEN= docker compose --env-file /dev/null --project-name "$OMV_COMPOSE_PROJECT" \
                        --project-directory "$OMV_DEPLOY_DIR" -f docker-compose.yml config --quiet
                '''
            }
        }

        stage('Go static checks') {
            steps {
                sh 'docker build --platform linux/amd64 -f dockerfile --target go_check .'
            }
        }

        stage('Build Alpine image') {
            steps {
                sh '''#!/bin/sh
                    set -eu
                    # 建置使用剛 checkout 的程式碼，執行期資料仍留在 OMV 既有目錄。
                    docker build --platform linux/amd64 -f dockerfile --target runtime -t "$ERP_IMAGE" .
                    docker image inspect --format '{{.Id}}' "$ERP_IMAGE" > image-id.txt
                    printf '%s\n' "$ERP_IMAGE" > image-tag.txt
                '''
                archiveArtifacts artifacts: 'image-id.txt,image-tag.txt,previous-image-id.txt', fingerprint: true
            }
        }

        stage('Verify persistent mounts') {
            steps {
                sh '''#!/bin/sh
                    set -eu
                    OMV_DEPLOY_DIR=$(cd "$OMV_DEPLOY_DIR" && pwd -P)
                    # 以 Compose 正規化結果為準，不再假定 /app/data 必定是 bind mount。
                    configuration=$(CLOUDFLARED_TOKEN= docker compose --env-file /dev/null \
                        --project-name "$OMV_COMPOSE_PROJECT" --project-directory "$OMV_DEPLOY_DIR" \
                        -f docker-compose.yml config --format json)
                    mounts=$(docker inspect --format '{{json .Mounts}}' ERP_Site)

                    # 只用新映像內的 Python 比對 JSON；不掛載資料、不連網、不啟動網站。
                    # 完整配置只經 stdin 傳遞，不寫入 Jenkins artifact 或列印。
                    printf '[%s,%s]' "$configuration" "$mounts" | docker run --rm -i --pull never \
                        --read-only --network none --entrypoint /app/.venv/bin/python "$ERP_IMAGE" -c '
import json
import sys

def verify(configuration, mounts):
    service = configuration["services"]["erp_service"]
    planned = {item["target"]: item for item in service.get("volumes", [])}
    existing = {item["Destination"]: item for item in mounts}
    required = {"/app/.env", "/app/data", "/app/database", "/app/page/static/staff"}
    if not required.issubset(planned) or not required.issubset(existing):
        raise ValueError("新版配置或既有容器缺少必要持久化掛載，需先人工確認資料位置。")
    if set(existing) - set(planned):
        raise ValueError("新版配置將移除既有掛載，停止更新以避免遺失資料入口。")
    for target, item in planned.items():
        kind = item["type"]
        if kind == "volume":
            source = configuration["volumes"][item["source"]]["name"]
        elif kind == "bind":
            source = item["source"]
        else:
            raise ValueError("網站存在未支援的掛載型別，請人工核對。")
        current = existing.get(target)
        if current is None:
            if target == "/app/page/static/product-images" and kind == "volume":
                print("新版配置新增 product_images 掛載；應用程式商品圖仍儲存在 /app/data/product-images。")
                continue
            raise ValueError("新版配置新增資料掛載，需先人工核對：" + target)
        actual_source = current.get("Name") if kind == "volume" else current.get("Source")
        if (current["Type"] != kind or actual_source != source
                or (not current["RW"]) != bool(item.get("read_only", False))):
            raise ValueError("掛載型別、來源或讀寫模式不同，停止更新：" + target)
    print("既有資料、SQLite、照片及新版配置的掛載比對通過。")

try:
    configuration, mounts = json.load(sys.stdin)
    verify(configuration, mounts)
except (KeyError, TypeError, ValueError) as error:
    message = str(error) if isinstance(error, ValueError) and not isinstance(error, json.JSONDecodeError) else "配置或掛載 JSON 不完整。"
    print(message, file=sys.stderr)
    sys.exit(1)
'
                '''
            }
        }

        stage('Update OMV website') {
            steps {
                sh '''#!/bin/sh
                    set -eu
                    OMV_DEPLOY_DIR=$(cd "$OMV_DEPLOY_DIR" && pwd -P)
                    # 長時間建置期間若網站被其他人換版，停止此次部署，避免覆蓋新版本。
                    test "$(docker inspect --format '{{.Id}}' ERP_Site)" = "$(cat previous-container-id.txt)" \
                        || { echo '建置期間 ERP_Site 已被換版，停止此次部署。' >&2; exit 1; }

                    # 每次保留獨立配置；工作區清理後仍可在 OMV 維護已發布的版本。
                    release_dir="$OMV_DEPLOY_DIR/.jenkins-deploy/$ERP_RELEASE"
                    mkdir -p "$release_dir"
                    cp docker-compose.yml "$release_dir/docker-compose.yml"
                    printf 'ERP_IMAGE=%s\n' "$ERP_IMAGE" > "$release_dir/image.env"
                    cp previous-image-id.txt "$release_dir/previous-image-id.txt"

                    # 只更新網站，不停止 Tunnel、不操作 MSSQL，也不刪除任何 volume。
                    # --project-directory 固定 bind 來源；volume 名稱依同一 project 計算。
                    # Tunnel 不在更新範圍，清空其額外插值變數，不另存 token。
                    CLOUDFLARED_TOKEN= docker compose --env-file "$release_dir/image.env" --project-name "$OMV_COMPOSE_PROJECT" \
                        --project-directory "$OMV_DEPLOY_DIR" -f "$release_dir/docker-compose.yml" \
                        up -d --no-deps --no-build --pull never --wait --wait-timeout 300 erp_service

                    printf '%s\n' "$release_dir" > "$OMV_DEPLOY_DIR/.jenkins-deploy/current-release.txt"
                    echo 'OMV 網站已更新，容器健康檢查通過。'
                '''
            }
        }
    }

    post {
        failure {
            echo '流程失敗；若已進入容器更新階段，請檢查 ERP_Site 健康狀態。此流程不自動回復版本，先前映像與發布配置會保留。'
        }
    }
}
