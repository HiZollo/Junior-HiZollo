import { TextDisplayBuilder } from 'discord.js';
import { BullsAndCows } from '@hizollo/games';
import { DjsGameWrapper, DjsTopLevelComponent } from './DjsGameWrapper';
import gameString from '../../features/info/gameString';
import format from '../../features/utils/format';
import removeMd from '../../features/utils/removeMd';
import { BullsAndCowsStrings, DjsBullsAndCowsOptions, DjsMoveOutcome } from '../../typings/game';

const MAX_HISTORY_LENGTH = 3500;

export class DjsBullsAndCows extends DjsGameWrapper<BullsAndCows, BullsAndCowsStrings> {
  public readonly hardMode: boolean;

  protected readonly acceptsMessages: boolean = true;

  private readonly history: string[] = [];
  private historyLength: number = 0;

  constructor({ players, answerLength = 4, hardMode = false, ...options }: DjsBullsAndCowsOptions) {
    super(options, new BullsAndCows({ players, answerLength }), gameString.bullsAndCows);
    this.hardMode = hardMode;
  }

  protected applyInput(input: string): DjsMoveOutcome | null {
    if (!/^\d+$/.test(input)) return null;

    const result = this.game.guess([...input].map(Number));
    if (result.error) return null;

    const line = format(this.strings.query, { a: result.a, b: result.b, query: input });
    this.history.push(line);
    this.historyLength += line.length + 1;

    while (this.historyLength > MAX_HISTORY_LENGTH && this.history.length > 1) {
      this.historyLength -= this.history.shift()!.length + 1;
    }
    return {};
  }

  protected endContent(): string {
    const result = this.game.result;
    if (result?.kind === "win") {
      return format(this.strings.endMessages.win, {
        player: result.winners.map(p => `<@${p.id}>`).join('、'),
        answer: this.game.answer.join('')
      });
    }
    return super.endContent();
  }

  protected renderBody(): DjsTopLevelComponent[] {
    const header = format(this.strings.initial, { player: removeMd(this.game.players.list[0].username) });
    const lines = this.hardMode ? this.history.slice(-1) : this.history;
    return [new TextDisplayBuilder().setContent([header, ...lines].join('\n'))];
  }
}
