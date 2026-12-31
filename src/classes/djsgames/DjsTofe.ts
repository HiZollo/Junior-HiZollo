import { ActionRowBuilder, ButtonBuilder, ButtonStyle, TextDisplayBuilder } from 'discord.js';
import { Tofe, TofeDirection } from '@hizollo/games';
import { DjsGameWrapper, DjsTopLevelComponent } from './DjsGameWrapper';
import gameString from '../../features/info/gameString';
import format from '../../features/utils/format';
import { DjsMoveOutcome, DjsTofeOptions, TofeStrings } from '../../typings/game';

const DIRECTIONS: readonly string[] = ["up", "down", "left", "right"] satisfies TofeDirection[];

export class DjsTofe extends DjsGameWrapper<Tofe, TofeStrings> {
  constructor({ players, hardMode, ...options }: DjsTofeOptions) {
    super(options, new Tofe({ players, hardMode }), gameString.tofe);
  }

  protected applyInput(input: string): DjsMoveOutcome | null {
    if (!DIRECTIONS.includes(input)) return null;
    return this.game.operate(input as TofeDirection).error ? null : {};
  }

  protected endContent(): string {
    if (this.game.result?.kind === "lose") {
      return format(this.strings.endMessages.lose, { player: `<@${this.game.players.list[0].id}>` });
    }
    return super.endContent();
  }

  protected renderBody(): DjsTopLevelComponent[] {
    const components: DjsTopLevelComponent[] = [
      new TextDisplayBuilder().setContent(format(this.strings.score, { score: this.game.score }))
    ];

    for (let i = 0; i < this.game.boardSize; i++) {
      const row = new ActionRowBuilder<ButtonBuilder>();
      for (let j = 0; j < this.game.boardSize; j++) {
        const number = this.game.board[i][j];
        row.addComponents(new ButtonBuilder()
          .setCustomId(`HZG_BOARD_${i}_${j}`)
          .setLabel(number === null ? '\u200b' : `${number}`)
          .setStyle(number === this.game.goal ? ButtonStyle.Success : ButtonStyle.Primary)
          .setDisabled(true)
        );
      }
      components.push(row);
    }

    if (this.game.phase === "ongoing") {
      components.push(...this.directionPad());
    }
    return components;
  }

  private directionPad(): ActionRowBuilder<ButtonBuilder>[] {
    const blank = (id: number) => new ButtonBuilder()
      .setCustomId(`HZG_BLANK_${id}`)
      .setLabel('\u200b')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(true);
    const arrow = (direction: TofeDirection) => new ButtonBuilder()
      .setCustomId(`HZG_PLAY_${direction}`)
      .setLabel(this.strings.controller[direction])
      .setStyle(ButtonStyle.Primary);

    return [
      new ActionRowBuilder<ButtonBuilder>().addComponents(blank(1), arrow("up"), blank(2)),
      new ActionRowBuilder<ButtonBuilder>().addComponents(arrow("left"), arrow("down"), arrow("right"))
    ];
  }
}
