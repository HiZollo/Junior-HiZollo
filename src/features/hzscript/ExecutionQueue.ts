/*
 *
 * Copyright 2026 HiZollo Dev Team <https://github.com/hizollo>
 *
 * This file is a part of Junior HiZollo.
 *
 * Junior HiZollo is free software: you can redistribute it and/or
 * modify it under the terms of the GNU General Public License
 * as published by the Free Software Foundation, either version 3 of the
 * License, or (at your option) any later version.
 *
 * Junior HiZollo is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with Junior HiZollo. If not, see <https://www.gnu.org/licenses/>.
 */

/**
 * 限制同時執行數量的佇列，超過上限的工作會依序等待
 */
export class ExecutionQueue {
  private running = 0;
  private waiting: (() => void)[] = [];

  /**
   * @param maxRunning 最多同時執行幾個工作
   * @param maxWaiting 最多幾個工作可以排隊
   */
  constructor(private maxRunning: number, private maxWaiting: number) {}

  /** 執行中與排隊中的工作總數 */
  get size(): number {
    return this.running + this.waiting.length;
  }

  /** 新工作是否需要排隊 */
  get isBusy(): boolean {
    return this.running >= this.maxRunning;
  }

  /** 是否連排隊的位置都沒有了，呼叫 {@link run} 前應先檢查 */
  get isFull(): boolean {
    return this.isBusy && this.waiting.length >= this.maxWaiting;
  }

  public async run<T>(task: () => Promise<T>): Promise<T> {
    if (this.isBusy) await new Promise<void>(resolve => this.waiting.push(resolve));
    else this.running++;

    try {
      return await task();
    } finally {
      // 名額直接交給下一個工作，所以 running 不變
      const next = this.waiting.shift();
      if (next) next();
      else this.running--;
    }
  }
}
