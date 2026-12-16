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

export const Useful = [
  '人就像一棵樹，用斧頭砍就會死',
  '人和冰不一樣，在炎熱的天氣下對人搧風，人會覺得涼快，但在炎熱的天氣下對冰搧風，冰會融得更快',
  '北極熊不只會在北極出現，企鵝也不一定只在南極出現，事實上，牠們都有可能出現在動物園裡',
  '在北極，一分鐘等於六十秒',
  '如果你把水加熱到沸騰狀態，它會非常地燙',
  '根據數千年來的醫學統計，人只要喝下了水，就很可能在接下來的一百年內死亡',
  '人其實可以喝岩漿，只是一輩子只能喝一次',
  '據統計，所有經歷過離婚的人，全部都曾經結過婚',
  '如果你每天早上省下一杯咖啡錢，十年後你還是買不起陶朱隱園',
  '一次性喝太多水會導致你的體重瞬間飆升，實驗研究指出，如果你一次喝下 1000 毫升的水，體重就會直接增加一公斤',
  '一有一劃，二有二劃，三有三劃，但四有五劃，而五有四劃',
  '兩個字其實是三個字',
  '生魚片其實是死魚片',
  '在等紅燈時其實是在等綠燈',
  '飲水機其實是出水機，人才是飲水機',
  '肉夾饃其實是饃夾肉',
  '一個半小時其實是三個半小時，三個半小時其實是七個半小時，n 個半小時其實是 2n+1 個半小時',
  '曬太陽其實是你被太陽曬，吹冷氣其實是你被冷氣吹，看醫生其實是你被醫生看，打麻醉其實是你被麻醉打',
  '避雷針其實一點都不避雷',
  '冰箱是櫃子，冰櫃才是箱子',
  '研究顯示，過越多生日的人越長壽',
  '咖啡是一種豆漿，巧克力是一種豆乾，烏龍茶是一種蔬菜湯',
  '如果你殺了一個殺人犯，這個世界上的殺人犯並不會因此減少',
  '買礦泉水盡量不要買大瓶的，裡面摻水摻得比較多',
  '蠟燭的火焰聞起來像是燒焦的鼻毛，如果你沒有聞到，代表你離得不夠近',
  '如果你晚上害怕一個人睡覺，那你可以半個人睡覺，這樣害怕的就是別人了',
  () => {
    const today = new Date(Date.now() + 8 * 60 * 60 * 1000);
    const ay = today.getUTCFullYear();
    const am = today.getUTCMonth()+1;
    const ad = today.getUTCDate();

    const tomorrow = new Date(Date.now() + 32 * 60 * 60 * 1000);
    const by = tomorrow.getUTCFullYear();
    const bm = tomorrow.getUTCMonth()+1;
    const bd = tomorrow.getUTCDate();

    return `今天是費馬大定理日，對於任意的整數 n≥3，都有 ${ay}ⁿ≠${am}ⁿ+${ad}ⁿ，下一個這樣的日子是 ${by} 年 ${bm} 月 ${bd} 日`
  },
];
