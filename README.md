# STACK. Ver.2.2
- エンジンを独立ページから廃止し、WALLET / INVEST / TRADE / EDGE 各ページ内へ配置。
- 各ページに「このページを更新」ボタン。
- HOMEに「今日の情報に更新」。
- USD/JPY・BTC/JPY・ETH/JPYは公開APIから日次更新。取得失敗時は再読込可能。
- 長期投資は目標比率と現在評価額から今月買付額を計算。
- TRADEは予算・候補スコア・ENTRY・利確・損切から投入上限とRisk/Rewardを計算。
- EDGEは推定複勝率55%以上・EV1.05以上のみ条件通過。
- WALLETは31日以上未更新のデータを警告。

市場株価のLIVE取得は次段階で専用Market Data APIを接続する前提です。
