import { ActionRowBuilder, ButtonBuilder, ButtonStyle, TextDisplayBuilder } from 'discord.js';
import { TicTacToe } from '@hizollo/games';
import { DjsGameWrapper, DjsTopLevelComponent } from './DjsGameWrapper';
import gameString from '../../features/info/gameString';
import format from '../../features/utils/format';
import { DjsMoveOutcome, DjsTicTacToeOptions, TicTacToeStrings } from '../../typings/game';

export class DjsTicTacToe extends DjsGameWrapper<TicTacToe, TicTacToeStrings> {
  constructor({ players, boardSize = 3, ...options }: DjsTicTacToeOptions) {
    if (!(1 <= boardSize && boardSize <= 4)) {
      throw new Error("Parameter boardSize has to be in [1, 4].");
    }
    super(options, new TicTacToe({ players, boardSize }), gameString.ticTacToe);
  }

  protected applyInput(input: string): DjsMoveOutcome | null {
    const [row, col] = input.split('_').map(Number);
    return this.game.play(row, col).error ? null : {};
  }

  protected botMove(): DjsMoveOutcome | null {
    const result = this.game.playBot();
    return result.error ? null : {};
  }

  protected renderBody(): DjsTopLevelComponent[] {
    const components: DjsTopLevelComponent[] = [];

    if (this.game.phase === "ongoing") {
      const player = this.game.players.current;
      components.push(new TextDisplayBuilder().setContent(
        format(this.strings.nowPlayer, { player: `<@${player.id}>`, symbol: this.strings.symbols[this.game.players.turn] })
      ));
    }

    for (let i = 0; i < this.game.boardSize; i++) {
      const row = new ActionRowBuilder<ButtonBuilder>();
      for (let j = 0; j < this.game.boardSize; j++) {
        const cell = this.game.board[i][j];
        row.addComponents(new ButtonBuilder()
          .setCustomId(`HZG_PLAY_${i}_${j}`)
          .setLabel(cell === null ? this.strings.labels[i][j] : this.strings.symbols[cell])
          .setStyle(ButtonStyle.Primary)
          .setDisabled(cell !== null || this.game.phase !== "ongoing")
        );
      }
      components.push(row);
    }

    return components;
  }
}
