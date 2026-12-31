import { readFileSync } from 'fs';
import { join } from 'path';
import { MediaGalleryBuilder, TextDisplayBuilder } from 'discord.js';
import { createCanvas, Image, SKRSContext2D } from '@napi-rs/canvas';
import { Chess, ChessColor, ChessNotationError, ChessPieceType, ChessSquare, ReadonlyPlayer } from '@hizollo/games';
import { DjsGameWrapper, DjsTopLevelComponent } from './DjsGameWrapper';
import gameString from '../../features/info/gameString';
import format from '../../features/utils/format';
import removeMd from '../../features/utils/removeMd';
import { ChessRejectedStrings, ChessStrings, DjsChessOptions, DjsGameFile, DjsMoveOutcome } from '../../typings/game';

const REJECTED_KEYS: Record<Exclude<ChessNotationError, "InvalidNotation">, keyof ChessRejectedStrings> = {
  IllegalMove: "illegalMove",
  AmbiguousMove: "ambiguousMove",
  PromotionRequired: "promotionRequired"
};

const BOARD_FILE_NAME = 'chess.png';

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
    const components: DjsTopLevelComponent[] = [];

    if (this.game.phase === "ongoing") {
      const player = this.game.players.current;
      components.push(new TextDisplayBuilder().setContent(
        format(this.strings.nowPlayer, { player: `<@${player.id}>`, symbol: this.strings.symbols[this.game.players.turn] })
      ));
    }
    components.push(new MediaGalleryBuilder().addItems(item => item.setURL(`attachment://${BOARD_FILE_NAME}`)));

    return components;
  }

  protected renderFiles(): DjsGameFile[] {
    return [{ name: BOARD_FILE_NAME, data: drawBoard(this.game) }];
  }
}


const SQUARE_SIZE = 64;
const LIGHT_SQUARE = '#f0d9b5';
const DARK_SQUARE = '#b58863';
const LAST_MOVE_HIGHLIGHT = 'rgba(150, 200, 0, 0.4)';
const CHECK_HIGHLIGHT = 'rgba(255, 0, 0, 0.6)';

/**
 * 以白方視角同步渲染棋盤
 */
function drawBoard(game: Chess): Promise<Buffer> {
  const canvas = createCanvas(SQUARE_SIZE * 8, SQUARE_SIZE * 8);
  const ctx = canvas.getContext('2d');
  const position = game.position;

  // 棋盤格子
  for (let square = 0; square < 64; square++) {
    const [x, y] = squareOrigin(square);
    ctx.fillStyle = ((square & 7) + (square >> 3)) % 2 === 0 ? DARK_SQUARE : LIGHT_SQUARE;
    ctx.fillRect(x, y, SQUARE_SIZE, SQUARE_SIZE);
  }

  // 上一手的底色凸顯
  const lastMove = game.history[game.history.length - 1]?.move;
  if (lastMove) {
    ctx.fillStyle = LAST_MOVE_HIGHLIGHT;
    for (const square of [lastMove.from, lastMove.to]) {
      const [x, y] = squareOrigin(square);
      ctx.fillRect(x, y, SQUARE_SIZE, SQUARE_SIZE);
    }
  }

  // 將軍時標記王的位置
  if (game.inCheck()) {
    const [x, y] = squareOrigin(position.kingSquare(game.turn));
    const center = SQUARE_SIZE / 2;
    const gradient = ctx.createRadialGradient(x + center, y + center, 0, x + center, y + center, center);
    gradient.addColorStop(0, CHECK_HIGHLIGHT);
    gradient.addColorStop(1, 'rgba(255, 0, 0, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(x, y, SQUARE_SIZE, SQUARE_SIZE);
  }

  drawCoordinates(ctx);

  // 渲染所有棋子
  for (let square = 0; square < 64; square++) {
    const piece = position.board[square];
    if (!piece) continue;
    const [x, y] = squareOrigin(square);
    ctx.drawImage(pieceImage(piece.color, piece.type), x, y, SQUARE_SIZE, SQUARE_SIZE);
  }

  return canvas.encode('png');
}

/**
 * 指定方格左上角的圖片座標
 */
function squareOrigin(square: ChessSquare): [number, number] {
  return [(square & 7) * SQUARE_SIZE, (7 - (square >> 3)) * SQUARE_SIZE];
}

/**
 * 繪製座標
 */
function drawCoordinates(ctx: SKRSContext2D): void {
  const padding = 3;
  ctx.font = `bold ${Math.round(SQUARE_SIZE / 5)}px sans-serif`;

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  for (let rank = 0; rank < 8; rank++) {
    ctx.fillStyle = rank % 2 === 0 ? LIGHT_SQUARE : DARK_SQUARE;
    ctx.fillText(`${rank + 1}`, padding, (7 - rank) * SQUARE_SIZE + padding);
  }

  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  for (let file = 0; file < 8; file++) {
    ctx.fillStyle = file % 2 === 0 ? LIGHT_SQUARE : DARK_SQUARE;
    ctx.fillText(String.fromCharCode(97 + file), (file + 1) * SQUARE_SIZE - padding, 8 * SQUARE_SIZE - padding);
  }
}


// Cburnett 的西洋棋圖片
const PIECE_DIR = join(__dirname, '..', '..', 'pictures', 'chess');
const pieceImages = new Map<string, Image>();

function pieceImage(color: ChessColor, type: ChessPieceType): Image {
  const fileName = `Chess_${type}${color === "w" ? 'l' : 'd'}t45.svg`;

  let image = pieceImages.get(fileName);
  if (!image) {
    image = new Image();
    image.src = readFileSync(join(PIECE_DIR, fileName));
    pieceImages.set(fileName, image);
  }
  return image;
}
