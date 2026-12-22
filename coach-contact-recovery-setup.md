# コーチ連絡先の別端末からの公開取り消し

担当フォルダの「別端末から公開を取り消す」は、共有の取り消しコードを使います。
Googleログインは不要です。Firebase匿名認証は既存機能と同様に内部で使います。
コードを知る人は公開連絡先を取り下げられます。コードは公開URLやLINEに載せないでください。

## Firebase管理担当者による初回設定

GitHubの更新だけでは本番ルールは変わりません。Firebase Consoleの
Realtime Database → ルールで現行JSONを保存し、以下を**既存ルールに統合**してください。
他のルールやデータを置き換えないでください。

1. ルートの `.read` を `false` にします。ルート全体の取得はできなくなります。
   各子ノードの従来の読み取りを維持するため、既存のルート直下の
   `$path` に `".read": "$path !== 'coachDirectoryDeleteRequests'"` を追加します。
   ルートを直接取得する既存機能がある場合は事前に検証してください。
2. `$path` の `.write` を
   `$path !== 'coachPublicDirectory' && $path !== 'coachDirectoryDeleteRequests'`
   にします。既存の他の条件があれば保持してください。
3. ルート直下に次のノードを追加します。REPLACE_WITH_RANDOM_SECRET は
   パスワード管理ツールで生成した32文字以上のランダムな共有コードに置き換えます。
   コードはGitHubや公開ページに保存しないでください。

```json
"coachDirectoryDeleteRequests": {
  ".read": false,
  "$id": {
    ".write": "auth != null && ((!data.exists() && newData.child('uid').val() === auth.uid && newData.child('code').isString() && newData.child('code').val() === 'REPLACE_WITH_RANDOM_SECRET') || (!newData.exists() && data.child('uid').val() === auth.uid))",
    ".validate": "newData.hasChildren(['uid','code'])"
  }
}
```

4. `coachPublicDirectory/$id/.write` の既存条件の末尾に、次の条件を OR で追加します。
   既存の所有者・管理者条件は維持します。

```text
|| (auth != null && !newData.exists() && root.child('coachDirectoryDeleteRequests').child($id).child('uid').val() === auth.uid)
```

5. ルールプレイグラウンド等で、未認証・誤コードの拒否、要求の読み取り拒否、
   正しいコードの要求作成と対象削除、別UIDの削除拒否、通常の公開・更新を検証して公開します。
   Firebaseのルールは親の許可が子にも適用されるため、ルートの公開許可が残っていないことを確認します。
6. 担当フォルダ → 「別端末から公開を取り消す」→ 対象者 → コード入力で操作します。

取り消すのは公開連絡先だけです。担当フォルダの名簿は変更しません。
通信が途切れた場合は公開ページで状態を確認してください。
