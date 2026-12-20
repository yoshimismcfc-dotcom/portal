# コーチ連絡先の公開設定

公開ページは `coach-contact.html` です。公開URLを知る人は掲載内容を閲覧できます。検索除外はアクセス制限ではありません。本人が電話・LINEそれぞれの公開を了解してから掲載してください。

## 本番で必要な設定

1. Firebase Authentication の Google プロバイダと公開サイトの承認済みドメインを確認します。
2. 管理者が信頼できる公開担当者に Admin SDK で `coachDirectoryEditor: true` のカスタムクレームを付与します。一般利用者には付与しません。付与後は再認証してください。
3. 既存の Realtime Database ルールをバックアップし、以下の専用パスのルールを既存ルールへ統合します。上位に広い読み書き許可がある場合、子のルールでは取り消せません。既存パスを含む全体のアクセス権を管理者が確認してください。ルールの全面置換はしないでください。
4. 公開担当者の `staff/coach` 読み取り権限を確認します。公開用パス以外の読み取り範囲を広げないでください。
5. テスト環境で未認証の書き込み拒否、権限のない認証者の拒否、権限者の公開・取消、公開ページの読み取りを確認します。

以下は統合用の例です。既存ルールとの整合性確認が必要です。

```json
{
  "coachPublicDirectory": {
    ".read": true,
    "$id": {
      ".write": "auth != null && auth.token.coachDirectoryEditor === true",
      ".validate": "newData.hasChildren(['role', 'name'])",
      "role": { ".validate": "newData.isString() && newData.val().length <= 40" },
      "name": { ".validate": "newData.isString() && newData.val().length <= 60" },
      "phone": { ".validate": "newData.isString() && (newData.val() === '' || newData.val().matches(/^tel:(0[0-9]{9,10}|[+]81[0-9]{9,10})$/))" },
      "line": { ".validate": "newData.isString() && (newData.val() === '' || newData.val().matches(/^https:\\/\\/(line\\.me|lin\\.ee)\\//))" },
      "$other": { ".validate": false }
    }
  }
}
```

## 運用

担当フォルダで電話・LINE URLを入力し、公開設定で担当者を選びます。各項目の本人了解を確認して公開します。担当変更・削除・連絡先変更時は公開設定も更新または取り消してください。公開を取り消しても保存済みのコピーは回収できません。公開設定画面から、担当フォルダから削除された人の掲載も取り消せます。

GitHubへ連絡先をコミットする必要はありません。認証・ルール設定が未完了の場合、公開機能は利用できません。
