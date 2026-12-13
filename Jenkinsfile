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
                    test -d "$OMV_DEPLOY_DIR/data" || { echo '找不到既有部署的 data 目錄。' >&2; exit 1; }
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
                    test "$(docker inspect --format '{{range .Mounts}}{{if eq .Destination "/app/.env"}}{{.Source}}{{end}}{{end}}' ERP_Site)" = "$OMV_DEPLOY_DIR/.env" \
                        || { echo '.env 實際掛載來源與部署目錄不符。' >&2; exit 1; }
                    test "$(docker inspect --format '{{range .Mounts}}{{if eq .Destination "/app/data"}}{{.Source}}{{end}}{{end}}' ERP_Site)" = "$OMV_DEPLOY_DIR/data" \
                        || { echo 'data 實際掛載來源與部署目錄不符。' >&2; exit 1; }
                    test "$(docker inspect --format '{{range .Mounts}}{{if eq .Destination "/app/page/static/staff"}}{{.Name}}{{end}}{{end}}' ERP_Site)" = "${OMV_COMPOSE_PROJECT}_staff_photos" \
                        || { echo '照片 volume 與既有 project 預期名稱不符，停止更新。' >&2; exit 1; }

                    docker inspect --format '{{.Id}}' ERP_Site > previous-container-id.txt
                    docker inspect --format '{{.Image}}' ERP_Site > previous-image-id.txt
                    # 只驗證配置；不把含帳密的 .env 當作 Compose 插值來源或印出展開結果。
                    docker compose --env-file /dev/null --project-name "$OMV_COMPOSE_PROJECT" \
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
                    # --project-directory 固定 .env/data 的相對路徑；--wait 確認新網站健康。
                    docker compose --env-file "$release_dir/image.env" --project-name "$OMV_COMPOSE_PROJECT" \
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
