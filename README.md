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

## Ver.2.7 成長設計
- 各ENGINEの提案時点の入力・予測・モデルVersionを保存する `engine_predictions`
- 後から実結果・評価指標を紐付ける `engine_outcomes`
- EDGE: BET数 / 的中率 / 回収率 / 条件別成績へ拡張
- TRADE: 勝率 / 累計損益 / Profit Factor / 最大DD / ベンチマーク比較へ拡張
- INVEST: STACK配分 vs オルカン/S&P500等のベンチマーク
- ALLOCATION: 計画資産形成額 vs 実績から月間形成能力を学習
- 短期成績でルールを即変更せず、学習用と検証用を分離する前提

## Ver.2.8 FX EVENT ENGINE
- TRADEとは別にFXページを追加
- ユーザー入力は「FX資金上限」「1回の最大許容損失」のみ
- Alpha Vantage FX_DAILY + NEWS_SENTIMENT をサーバー側で取得
- USD/JPYのトレンド、ATR、5日/20日変化、マクロニュース文脈を解析
- 条件不足やイベント警戒時間は NO TRADE
- 条件通過時は方向、投入上限、ENTRY、利確、損切、時間EXITを簡潔に表示
- 将来のLEARNING: 通貨ペア別 / LONG-SHORT別 / 時間帯別 / イベント別の勝率・PF・DD

## Ver.2.9 EDGE execution loop
- 発走時刻を候補データとして扱う
- WATCH / FINAL BUY / CLOSED を分離
- FINALは発走15分前以内、購入目安は発走5分前まで
- 購入順は FINAL → 発走が近い → EV の順
- 「購入した｜LOCK」で購入時点の馬・オッズ・推定確率・EVを edge_bets に固定保存
- MY BETSで候補変動後も購入済みを保持
- 結果・払戻データが入るとBET数・的中率・回収率へ反映

## Ver.3.2 AUTO LEARNING
- TRADE/CRYPTO提案時の予測スナップショットを自動保存
- 次回以降の起動時に観測可能な結果を自動取得し勝敗/リターンを記録
- EDGEは購入LOCK時に予測を保存、結果保存時に学習データへ自動反映
- モデル成績はサンプル数・勝率・平均リターンを自動集計
- 短期サンプルでルール自動変更はしない。モデル昇格は将来の検証レイヤーで行う

## Ver.3.4 HISTORICAL BRAIN + GROWTH DASHBOARD
- 過去日足を各日時点までの情報だけで再計算するバックテストAPI
- 1/3/5/10/20営業日後を答え合わせ
- 成長ページをSTACK BRAINへ刷新
- Historical / Live / Model / Validation を分離表示
- TRADEの過去観測数、BUY数、5日後プラス率、平均5日リターン
- EDGEのLIVE BET数、的中率、回収率
- CRYPTO日次観測数
- モデル品質と未使用期間検証を表示
 
## Ver.3.6 EDGE 20Y BRAIN
- NAR公式月次レースZIPを2006年頃から20年分バックフィル
- 競馬場×距離、枠、騎手、騎手×距離、天候、馬場の3着内率を集計
- n<30は今日の推定に使用せず、サンプル数に応じて縮約
- 今日の複勝オッズから損益分岐確率を算出し、統計推定との差をEDGEとして評価
- 期待回収率 = 推定複勝率 × 複勝オッズ中央値
- 注意: NAR公式のレース情報は1998年以降取得可能だが、公式オッズCSVは2026年3月以降。そのため20年は能力/コース/騎手/天候/馬場の構造統計、オッズ別回収率の厳密な長期検証は2026年3月以降を使用

## Ver.3.6.1 EDGE SAFETY GATE
- 期待回収100% / EDGE 0pt の候補表示を禁止
- BUY条件: EDGE >= +3pt
- BUY条件: 類似統計 effective n >= 100
- BUY条件: 20Y BRAIN >= 5,000観測
- BUY条件: 推定確率から1.28標準誤差を差し引いた保守期待回収率 >= 103%
- 条件未達は理由付き NO BET
- 推定確率、損益分岐、EDGE、期待回収、保守期待回収、n を同時表示

## Ver.3.8 FX DISTORTION SENSOR
- FXを「毎日売買するページ」から「異常検知センサー」へ変更
- USD/JPY・EUR/USD・GBP/USDの60分足を監視
- 過去最大約500本の1時間リターンから平均・標準偏差・Z-scoreを算出
- 1.5σ未満 NORMAL / 1.5σ以上 WATCH / 2.5σ以上 RE-ANALYZE
- マクロニュース文脈があり反応が極端に小さい場合 UNDERREACTION候補
- 検出＝即売買にはしない。WATCH→再解析の二段階
- NORMALも含め全観測を保存し、将来1h/3h/6h/24hの結果検証へ拡張可能

## Ver.3.8.1 FX FREE DATA FIX
- Premium FX_INTRADAY を廃止
- 無料 FX_DAILY(full) + CURRENCY_EXCHANGE_RATE を使用
- 過去日次リターン分布から現在日のZ-scoreを算出
- USD/JPY・EUR/USD・GBP/USDを監視
- 画面に FREE DAILY と表示
- Alpha Vantage無料APIのレート制限時は部分エラーを保持し、取得できた通貨ペアだけで判定

## Ver.3.8.2 DATA SOURCE STABILITY
- FX distortion: Alpha Vantage依存を廃止し Frankfurter v2 に切替（API key不要・quotaなし）
- FXは20年の日次公的/中央銀行系レートを使用。ライブFX用途ではなく日次歪み検出用
- CRYPTO: CoinGecko Publicを主系、Alpha Vantage spotをフォールバック
- CoinGecko 429/障害時にBitcoin/ETH/SOLが画面全体で死なないようHTTP status検証を追加
- MARKET WALLETのUSDJPY換算もFrankfurter v2へ統一

## Ver.3.8.3 DEVICE SYNC
- PCのLocalStorageデータをスマホへ一括コピーする同期リンクを生成
- WALLET / EDGE BET / NO BET判定 / 学習 / 20Y BRAIN / FX履歴を対象
- URL fragment (#stack-sync=...) を利用するため同期payloadはWebサーバーへ送信されない
- スマホでリンクを開くと端末LocalStorageへ取り込み後、自動再読込
- これは手動端末コピー。リアルタイム双方向クラウド同期ではない
