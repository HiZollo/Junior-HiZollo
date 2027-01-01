/*
 * 
 * Copyright 2022 HiZollo Dev Team <https://github.com/hizollo>
 * 
 * This file is a part of Junior HiZollo.
 * 
 * Junior HiZollo is free software: you can redistribute it and/or 
 * modify it under the terms of the GNU General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 * 
 * Junior HiZollo is distributed in the hope that it will be useful, 
 * but WITHOUT ANY WARRANTY; without even the implied warranty of 
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with Junior HiZollo. If not, see <https://www.gnu.org/licenses/>.
 */

export default `
- 修復了一些 bug
  - 修正 HZNetwork 跨伺服器轉發會中斷的問題
  - 修正了很多錯字
  - 修復了 calc 指令的部分錯誤
- 遊戲相關
  - 遊戲的顯示方式全部改為 Components v2
  - 新增 \`chess\` 指令，現在你可以跟朋友下西洋棋了
  - 五子棋現在只能兩人對戰
  - 在多人遊戲中，如果玩家因為閒置或自願退出而只剩下一人時，剩下的玩家會自動獲勝
  - 在除了大老二的多人遊戲中，使用者閒置原本只會跳過回合，現在會直接被踢出遊戲
  - 大老二的思考時間縮短為 30 秒
  - 修正猜 AB 的說明中的思考時間
  - 現在五子棋（和新的西洋棋）在走出非法走步時，會有提示告訴你為什麼是非法的
- 新增 \`/hzs\` 指令與相關模組，可以編譯或執行 HiZollo Script
  - HiZollo Script 的語法在官方網站上有完整的[使用教學](<https://hizollo.ddns.net/tutorials>)
  - 如果你已經會寫程式了也可以直接參考[技術文件](<https://github.com/HiZollo/HiZollo-Script-Compiler/blob/main/docs/syntax.md>)
  - 目前可用的官方模組有 \`Math\`、\`time\` 與 \`io\`，詳情請參考[模組使用教學](<https://hizollo.ddns.net/tutorials/hzscript-modules>)或[標準庫文件](<https://github.com/HiZollo/HiZollo-Script-StdLib/tree/stable/docs>)
- 指令群組的幫助清單現在會顯示為下拉選單
- 移除 \`z\` 指令
- 移除 HiZollo 官方伺服器專用的 \`?\` 附加指令
`;
