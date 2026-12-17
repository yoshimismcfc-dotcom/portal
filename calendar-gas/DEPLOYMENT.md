# 吉見SMC カレンダー連携の本番デプロイ

GitHub Actions の **Calendar Apps Script** は、対象ファイルのプルリクエストと main への反映時にテストを実行します。本番反映は main を選び、**Run workflow** の **deploy** を実行します。**verify** は Google 接続先と現在の稼働版を読み取りで確認します。

## 初回の設定

1. GitHub の Settings → Environments に calendar-gas-production を作成し、デプロイ元を main に限定します。利用可能なら承認者を設定します。
2. その環境の変数 GAS_SCRIPT_ID に既存プロジェクトのスクリプト ID、GAS_DEPLOYMENT_ID に既存本番のデプロイ ID を設定します。公開 URL の末尾が /exec のものを選びます。
3. Apps Script ダッシュボードで管理 API へのアクセスを有効化します。OAuth クライアントを用意する Google Cloud プロジェクトで Apps Script API を有効化します。既存の Apps Script プロジェクトの Cloud プロジェクト関連付けを変える必要はありません。
4. 既存デプロイを管理する Google アカウントで、https://www.googleapis.com/auth/script.projects と https://www.googleapis.com/auth/script.deployments のスコープを許可し、オフラインアクセス用のリフレッシュトークンを取得します。OAuth クライアントに登録したリダイレクト URI を使い、Google の承認画面で操作してください。
5. 同じ環境のシークレットに GAS_OAUTH_CLIENT_ID、GAS_OAUTH_CLIENT_SECRET、GAS_OAUTH_REFRESH_TOKEN を登録します。OAuth 情報はコミット、実行ログ、チャットに貼り付けないでください。
6. GitHub の Settings → Secrets and variables → Actions → Variables にリポジトリ変数 GAS_PRODUCTION_ENABLED を作成して true にします。main で **verify** を実行し、現行版と公開 URL を確認します。

## 変更と復旧

- Code.gs と Admin.html を更新する際は、両方の表示バージョンを揃えます。公開 URL で更新を判別するため、Code.gs のページタイトルは既存版と異なるバージョンにします。
- デプロイ処理は、本番の稼働版と編集画面の保存済みコードが一致することを確認します。既存のファイルとマニフェストを保持して対象の2ファイルを置き換え、Git のコミットを説明に記録した新バージョンを作ります。同じデプロイ ID で稼働版を切り替えます。
- 公開ページの確認に失敗した場合、処理が変更した範囲を元の版と保存済みコードへ戻して確認します。自動復旧を検証できない場合は、ログに出た旧版を Apps Script の「デプロイを管理」で同じデプロイに設定し、公開 URL で表示を確認します。手動で稼働版を切り戻した場合は、次回の自動化を使う前にプロジェクト履歴から保存済みコードも照合してください。
- OAuth トークン失効時はシークレットを更新して **verify** を実行します。コードの発行処理はカレンダー・出欠・ドライブのデータ書き込みを行いません。
