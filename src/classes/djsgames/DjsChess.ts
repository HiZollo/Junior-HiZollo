import { TextDisplayBuilder } from 'discord.js';
import { Chess, ChessNotationError, ChessPiece, ReadonlyPlayer } from '@hizollo/games';
import { DjsGameWrapper, DjsTopLevelComponent } from './DjsGameWrapper';
import gameString from '../../features/info/gameString';
import format from '../../features/utils/format';
import removeMd from '../../features/utils/removeMd';
import { ChessRejectedStrings, ChessStrings, DjsChessOptions, DjsMoveOutcome } from '../../typings/game';

const REJECTED_KEYS: Record<Exclude<ChessNotationError, "InvalidNotation">, keyof ChessRejectedStrings> = {
  IllegalMove: "illegalMove",
  AmbiguousMove: "ambiguousMove",
  PromotionRequired: "promotionRequired"
};

export class DjsChess extends DjsGameWrapper<Chess, ChessStrings> {
  protected readonly acceptsMessages: boolean = true;

  private lastMoveNotice: string | null = null;

  constructor({ players, ...options }: DjsChessOptions) {
    super(options, new Chess({ players }), gameString.chess);
  }

  protected applyInput(input: string, player: ReadonlyPlayer): DjsMoveOutcome | null {
    const notation = input.trim();
    const result = this.game.play(notation);

    if (!result.error) {
      this.lastMoveNotice = format(this.strings.previous.move, { player: removeMd(player.username), move: result.san });
      return { notice: this.lastMoveNotice };
    }

    // 有可能只是收到一般的訊息，所以就不報錯
    if (result.error === "InvalidNotation") {
      return null;
    }

    const rejection = format(this.strings.rejected[REJECTED_KEYS[result.error]], { player: `<@${player.id}>`, move: notation });
    const notice = this.lastMoveNotice ? `${this.lastMoveNotice}\n${rejection}` : rejection;
    return { notice, newTurn: false };
  }

  protected endContent(): string {
    const outcome = this.game.outcome;
    if (this.game.result?.kind === "draw" && outcome && !("winner" in outcome)) {
      return this.strings.endMessages.draws[outcome.kind];
    }
    return super.endContent();
  }

  protected renderBody(): DjsTopLevelComponent[] {
    const lines: string[] = [];

    if (this.game.phase === "ongoing") {
      const player = this.game.players.current;
      lines.push(format(this.strings.nowPlayer, { player: `<@${player.id}>`, symbol: player.symbol }));
    }
    lines.push(this.boardContent());

    return [new TextDisplayBuilder().setContent(lines.join('\n'))];
  }

  private boardContent(): string {
    const board = this.game.position.board;
    const rows: string[] = [];

    for (let rank = 7; rank >= 0; rank--) {
      let row = '';
      for (let file = 0; file < 8; file++) {
        row += pieceToString(board[rank * 8 + file]);
      }
      rows.push(row);
    }
    return rows.join('\n');
  }
}

const PIECE_TABLE: Record<ChessPiece["type"], string> = {
  p: "Ｐ", n: "Ｎ", b: "Ｂ", r: "Ｒ", q: "Ｑ", k: "Ｋ"
};

function pieceToString(piece: ChessPiece | null): string {
  if (!piece) return "　";
  const symbol = PIECE_TABLE[piece.type];
  return piece.color === "w" ? symbol : symbol.toLowerCase();
}
