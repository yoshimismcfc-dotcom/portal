# コーチミーティングの本番設定

meeting.html は Firebase Auth のメール/パスワード認証と UID 別許可リストを使用する。Firebase Console でメール/パスワード認証を有効にし、コーチごとのアカウントを作成し、Realtime Database の coachMeetingsV1/access/<UID> に coach または admin を設定する。管理者はコンソールから設定する。パスワードは個別に配布する。

以下は既存ルールに追加する部分のみ。既存ルールを上書きしないこと。特に上位パスに広い .read/.write 許可があれば下位で取り消せないので、本機能を使用する前に必ず監査し、許可リストと所有者制限を実機で確認する。公開の上位ルールが残っている場合は運用不可。既存公開機能への影響がある場合は別の Firebase プロジェクトへ分離する。

```json
{
  "coachMeetingsV1": {
    "access": {
      "$uid": {
        ".read": "auth != null && auth.uid === $uid",
        ".write": false
      }
    },
    "meetings": {
      "$meeting": {
        "posts": {
          ".read": "auth != null && (root.child('coachMeetingsV1/access').child(auth.uid).val() === 'coach' || root.child('coachMeetingsV1/access').child(auth.uid).val() === 'admin')",
          "$post": {
            ".write": "auth != null && (root.child('coachMeetingsV1/access').child(auth.uid).val() === 'coach' || root.child('coachMeetingsV1/access').child(auth.uid).val() === 'admin') && ((!data.exists() && newData.child('uid').val() === auth.uid) || (data.exists() && (data.child('uid').val() === auth.uid || root.child('coachMeetingsV1/access').child(auth.uid).val() === 'admin') && (!newData.exists() || newData.child('uid').val() === data.child('uid').val())))",
            ".validate": "newData.hasChildren(['uid','topic','kind','name','body','owner','due','createdAt','updatedAt'])",
            "uid": {
              ".validate": "newData.isString()"
            },
            "topic": {
              ".validate": "newData.isString() && newData.val().matches(/^(0|1|2|3|4|new)$/)"
            },
            "kind": {
              ".validate": "newData.isString() && newData.val().length <= 20"
            },
            "name": {
              ".validate": "newData.isString() && newData.val().length > 0 && newData.val().length <= 50"
            },
            "body": {
              ".validate": "newData.isString() && newData.val().length > 0 && newData.val().length <= 3000"
            },
            "owner": {
              ".validate": "newData.isString() && newData.val().length <= 100"
            },
            "due": {
              ".validate": "newData.isString() && newData.val().length <= 10"
            },
            "createdAt": {
              ".validate": "newData.isNumber() && (!data.exists() || newData.val() === data.val())"
            },
            "updatedAt": {
              ".validate": "newData.isNumber()"
            },
            "$other": {
              ".validate": false
            }
          }
        }
      }
    }
  }
}
```

確認項目：未認証・未登録UIDの直接DBアクセス拒否、許可済み2端末間の投稿同期、他人の投稿編集拒否、管理者編集、通信切断時の保存エラー、LINE内ブラウザ、印刷。これらは未実施。会議IDはURLの meeting パラメータで指定する。