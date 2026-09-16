# STACK. Ver.2.5 COMPLETE

個人用の資産形成参謀。

- 財布: 自分しか知らない残高だけ入力
- 長期投資: 月予算だけ入力。PayPay銀行で取扱確認済みの標準ファンド群からSTACKが買付額を提示
- TRADE: 上限額だけ入力。株価OHLCVを自動取得し、候補・投入額・ENTRY・利確・損切を提示。Alpha Vantageキーが無ければStooqへフォールバック
- CRYPTO: CoinGecko市場データを自動取得
- EDGE: NAR地方競馬情報サイトから当日情報・オッズを取得し、条件通過時のみ複勝100円候補を表示
- 各ページの更新ボタンで外部データ再取得→再計算

Vercelへフォルダ内容をそのままデプロイ。ALPHA_VANTAGE_API_KEYは任意（未設定でもTRADEはStooqを試行）。
