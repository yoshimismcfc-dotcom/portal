# 吉見SMC FC Instagram連携

## 現状
ホームに表示枠を設置済みです。過去7件は確認済みの投稿を登録しています。自動同期は認証設定後に動作します。

## 有効化
1. Instagram公式アカウント yoshimi.smc.fc をプロアカウントに設定します。
2. Meta for Developers で Instagram Login 対応アプリを設定し、読み取り権限 instagram_business_basic を付与します。Facebookページの連携要否は採用するログイン方式によって異なります。
3. 取得した長期アクセストークンを GitHub リポジトリの Settings > Secrets and variables > Actions に INSTAGRAM_ACCESS_TOKEN という名前で登録します。トークンをコードや公開ファイルに記載しないでください。
4. Actions > Sync Instagram feed > Run workflow を実行し、成功と公開フィードを確認します。以後は6時間ごとに実行されます。

## 運用
- 投稿の日時順に並べ、画像や動画のサムネイルを使用します。カルーセルは代表画像を使用します。
- API失敗時は既存の一覧を保持します。トークンの期限を管理し、期限前に更新してください。
- GitHub Actions の実行許可と main への書き込み許可が必要です。リポジトリの保護設定によっては管理者設定が必要です。
- Instagram側の画像URLは期限付きです。取得できない場合は投稿リンクを表示します。
- 投稿の公開・削除はInstagram側で行ってください。公開フィードには公開投稿の情報だけを含めます。
