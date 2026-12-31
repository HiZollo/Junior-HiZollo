import { TextDisplayBuilder } from 'discord.js';
import { Gomoku, ReadonlyPlayer } from '@hizollo/games';
import { DjsGameWrapper, DjsTopLevelComponent } from './DjsGameWrapper';
import gameString from '../../features/info/gameString';
import format from '../../features/utils/format';
import removeMd from '../../features/utils/removeMd';
import { DjsGomokuOptions, DjsMoveOutcome, GomokuStrings } from '../../typings/game';

const alphabets = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

export class DjsGomoku extends DjsGameWrapper<Gomoku, GomokuStrings> {
  protected readonly acceptsMessages: boolean = true;

  // The notice of the last move, kept so that a rejection can be shown below it
  private lastMoveNotice: string | null = null;

  constructor({ players, boardSize = 13, ...options }: DjsGomokuOptions) {
    if (!(5 <= boardSize && boardSize <= 13)) {
      throw new Error("Parameter boardSize has to be in [5, 13].");
    }
    super(options, new Gomoku({ players, boardSize }), gameString.gomoku);
  }

  protected applyInput(input: string, player: ReadonlyPlayer): DjsMoveOutcome | null {
    const match = input.trim().match(/^([a-z])(\d{1,2})$/i);
    if (!match) return null;

    const col = alphabets.indexOf(match[1].toUpperCase());
    const row = +match[2] - 1;
    const result = this.game.play(row, col);

    if (!result.error) {
      this.lastMoveNotice = format(this.strings.previous.move, { player: removeMd(player.username), col: alphabets[col], row: row + 1 });
      return { notice: this.lastMoveNotice };
    }

    const key = result.error === "Occupied" ? "occupied" : "outOfBoard";
    const rejection = format(this.strings.rejected[key], { player: `<@${player.id}>`, col: alphabets[col], row: row + 1 });
    const notice = this.lastMoveNotice ? `${this.lastMoveNotice}\n${rejection}` : rejection;
    return { notice, newTurn: false };
  }

  protected renderBody(): DjsTopLevelComponent[] {
    const lines: string[] = [];

    if (this.game.phase === "ongoing") {
      const player = this.game.players.current;
      lines.push(format(this.strings.nowPlayer, { player: `<@${player.id}>`, symbol: this.strings.symbols[this.game.players.turn] }));
    }
    lines.push(this.boardContent());

    return [new TextDisplayBuilder().setContent(lines.join('\n'))];
  }

  private boardContent(): string {
    let content = this.strings.corner;
    for (let i = 0; i < this.game.boardSize; i++) {
      content += '\u200b' + this.strings.columns[i];
    }

    for (let i = this.game.boardSize - 1; i >= 0; i--) {
      content += '\n' + this.strings.rows[i];
      for (let j = 0; j < this.game.boardSize; j++) {
        const cell = this.game.board[i][j];
        content += cell === null ? this.strings.grid : this.strings.symbols[cell];
      }
    }
    return content;
  }
}
