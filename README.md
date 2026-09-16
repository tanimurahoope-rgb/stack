# STACK. Ver.2.4

## 今回の中身
- WALLET: 自分しか知らない残高・負債・基準日だけ入力。31日以上古い残高を警告。
- LONG INVEST ENGINE: 現在評価額/投入元本と目標比率から、今月の買付額を自動計算。
- TRADE ENGINE: Alpha Vantageの日足OHLCVを自動取得し、トレンド・出来高・ATRで候補をスキャン。予算の最大70%だけを条件通過候補へ配分し、ENTRY/利確/損切を機械計算。データ取得できない時はNO TRADE。
- CRYPTO ENGINE: CoinGeckoからBTC/ETH/SOLを自動取得。
- EDGE ENGINE: NAR地方競馬情報サイトの当日出馬表/複勝オッズをサーバー側で取得し、初期モデルで条件通過候補のみ複勝100円表示。取得失敗時はNO BET。

## TRADEを有効にする一回だけの設定
Vercel > Project Settings > Environment Variables に `ALPHA_VANTAGE_API_KEY` を追加して再デプロイ。
Alpha VantageのAPIキーは公式サイトで取得。

## 重要
EDGEの確率モデルはまだ「市場アンカー型の初期版」です。NARは2026年から公式CSVダウンロードを提供しているため、次段階では過去データをDBに蓄積し、アウト・オブ・サンプルのバックテストを行ってモデルを置き換える設計です。
