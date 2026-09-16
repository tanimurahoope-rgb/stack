# STACK. Ver.2.6

個人用の資産形成参謀。

## Ver.2.6 の自動処理
- HOME: WALLETから純資産と資金配分を自動計算
- 長期投資: 今月予算だけ入力 → VT/SPY/BNDの市場データを取得 → PayPay銀行で使う標準ファンドへの買付額を提案
- TRADE: 今日の上限だけ入力 → Alpha Vantage / fallbackから日足OHLCVを取得 → スコア、ATR、出来高、トレンドを計算 → 銘柄・投入額・ENTRY・利確・損切・時間EXITを表示
- CRYPTO: CoinGeckoからBTC/ETH/SOLを自動取得
- EDGE: NARの当日単勝・複勝オッズを取得 → 複勝100円の条件通過候補、またはNO BET

## Vercel
Environment Variables:
- `ALPHA_VANTAGE_API_KEY` 必須（TRADE/INVEST。取得失敗時は一部fallbackあり）

`index.html` がルートにある状態でVercelへデプロイしてください。
