import { CommandInteraction, Message } from "discord.js";
import { BigTwoOptions, BullsAndCowsOptions, ChessOptions, FinalCodeOptions, FlipTripOptions, GomokuOptions, LightsUpOptions, TicTacToeOptions, TofeOptions } from "@hizollo/games";

export interface DjsGameWrapperOptions {
  source: CommandInteraction | Message, 
  idleTimeMs?: number, 
  botDelayMs?: number
}

export interface DjsBigTwoOptions extends DjsGameWrapperOptions, BigTwoOptions {}

export interface DjsBullsAndCowsOptions extends DjsGameWrapperOptions, BullsAndCowsOptions {
  hardMode?: boolean
}

export interface DjsChessOptions extends DjsGameWrapperOptions, ChessOptions {}

export interface DjsFinalCodeOptions extends DjsGameWrapperOptions, FinalCodeOptions {}

export interface DjsFlipTripOptions extends DjsGameWrapperOptions, FlipTripOptions {}

export interface DjsGomokuOptions extends DjsGameWrapperOptions, GomokuOptions {}

export interface DjsLightsUpOptions extends DjsGameWrapperOptions, LightsUpOptions {}

export interface DjsTicTacToeOptions extends DjsGameWrapperOptions, TicTacToeOptions {}

export interface DjsTofeOptions extends DjsGameWrapperOptions, TofeOptions {}


/**
 * 附在主訊息上的檔案
 * - `name`: 檔案名稱
 * - `data`: 檔愛內容
 */
export interface DjsGameFile {
  name: string,
  data: Buffer | Promise<Buffer>
}

/**
 * 遊戲走了一步之後的結果
 * - `notice`: 有關此走步的資訊，會顯示在第一行
 * - `newTurn`: 是否把行棋權交給下一個玩家，預設為 true
 */
export interface DjsMoveOutcome {
  notice?: string,
  newTurn?: boolean
}

export interface GameStrings {
  name: string,
  playerLeft: string,
  playerIdle: string,
  controller: ControllerStrings,
  endMessages: EndMessageStrings
}

export interface BigTwoStrings extends GameStrings {
  ranks: string[], 
  suits: string[], 
  player: BigTwoPlayerStrings, 
  previous: BigTwoPreviousStrings, 
  tricks: BigTwoTrickStrings, 
  hbar: string, 
  nowPlayer: string, 
  cardsOnTable: string, 
  cardsLeft: string, 
  openCards: string, 
  controller: BigTwoControllerStrings
}

export interface BullsAndCowsStrings extends GameStrings {
  initial: string, 
  query: string
}

export interface ChessStrings extends GameStrings {
  symbols: string[], 
  previous: ChessPreviousStrings, 
  rejected: ChessRejectedStrings, 
  nowPlayer: string, 
  endMessages: ChessEndMessageStrings
}

export interface FinalCodeStrings extends GameStrings {
  previous: FinalCodePreviousStrings, 
  interval: string, 
  nowPlayer: string, 
  endMessages: FinalCodeEndMessageStrings
}

export interface FlipTripStrings extends GameStrings {
  numbers: string[], 
  pieces: string[], 
  endMessages: FlipTripEndMessageStrings
}

export interface GomokuStrings extends GameStrings {
  rows: string[], 
  columns: string[], 
  grid: string, 
  corner: string, 
  symbols: string[], 
  previous: GomokuPreviousStrings, 
  rejected: GomokuRejectedStrings, 
  nowPlayer: string, 
  endMessages: GomokuEndMessageStrings
}

export interface LightsUpStrings extends GameStrings {
  answerSymbols: string[], 
  currentAnswer: string, 
  controller: LightsUpControllerStrings
  endMessages: LightsUpEndMessageStrings
}

export interface TicTacToeStrings extends GameStrings {
  labels: string[][], 
  symbols: string[], 
  nowPlayer: string, 
  endMessages: TicTacToeEndMessageStrings
}

export interface TofeStrings extends GameStrings {
  score: string, 
  controller: TofeControllerStrings, 
  endMessages: TofeEndMessageStrings
}


export interface ControllerStrings {
  leave: string
}

export interface BigTwoControllerStrings extends ControllerStrings {
  cards: string
}

export interface LightsUpControllerStrings extends ControllerStrings {
  answer: string
}

export interface TofeControllerStrings extends ControllerStrings {
  up: string, 
  down: string, 
  left: string, 
  right: string
}


export interface EndMessageStrings {
  win: string,
  lose?: string,
  draw?: string,
  idle: string,
  stopped: string,
  deleted: string,
  renderFailed: string,
  botBroken?: string,
  gameStats: {
    header: string, 
    message: string
  }, 
  playerStats: {
    message: string
  }
}

export interface ChessEndMessageStrings extends EndMessageStrings {
  draw: string, 
  draws: ChessDrawStrings
}

export interface FinalCodeEndMessageStrings extends EndMessageStrings {
  lastPlayer: string
}

export interface FlipTripEndMessageStrings extends EndMessageStrings {
  lose: string
}

export interface GomokuEndMessageStrings extends EndMessageStrings {
  draw: string
}

export interface LightsUpEndMessageStrings extends EndMessageStrings {
  jackpot: string, 
  unansweredWin: string
}

export interface TicTacToeEndMessageStrings extends EndMessageStrings {
  draw: string
  botBroken: string,
}

export interface TofeEndMessageStrings extends EndMessageStrings {
  lose: string
}


export interface BigTwoPreviousStrings {
  play: string, 
  pass: string, 
  idle: string
}

export interface ChessPreviousStrings {
  move: string
}

export interface ChessRejectedStrings {
  illegalMove: string, 
  ambiguousMove: string, 
  promotionRequired: string
}

export interface ChessDrawStrings {
  stalemate: string, 
  insufficientMaterial: string, 
  fiftyMove: string, 
  threefoldRepetition: string
}

export interface FinalCodePreviousStrings {
  tooSmall: string, 
  tooLarge: string
}

export interface GomokuPreviousStrings {
  move: string
}

export interface GomokuRejectedStrings {
  outOfBoard: string, 
  occupied: string
}


export interface BigTwoPlayerStrings {
  cards: string, 
  menu: string, 
  pass: string, 
  play: string, 
  selected: string, 
  played: string, 
  passed: string, 
  invalid: string, 
  notYourTurn: string, 
  noSelection: string
}

export interface BigTwoTrickStrings {
  none: string, 
  single: string, 
  pair: string, 
  straight: string, 
  fullHouse: string, 
  fourOfAKind: string, 
  straightFlush: string
}