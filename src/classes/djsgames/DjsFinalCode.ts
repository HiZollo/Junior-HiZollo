import { TextDisplayBuilder } from 'discord.js';
import { FinalCode, FinalCodeGuess, ReadonlyPlayer } from '@hizollo/games';
import { DjsGameWrapper, DjsTopLevelComponent } from './DjsGameWrapper';
import gameString from '../../features/info/gameString';
import format from '../../features/utils/format';
import removeMd from '../../features/utils/removeMd';
import { DjsFinalCodeOptions, DjsMoveOutcome, FinalCodeStrings } from '../../typings/game';

export class DjsFinalCode extends DjsGameWrapper<FinalCode, FinalCodeStrings> {
  protected readonly acceptsMessages: boolean = true;

  // Whether someone guessed the answer, since the last remaining player also wins when everyone else leaves
  private answered: boolean = false;

  constructor({ players, min, max, ...options }: DjsFinalCodeOptions) {
    super(options, new FinalCode({ players, min, max }), gameString.finalCode);
  }

  protected applyInput(input: string, player: ReadonlyPlayer): DjsMoveOutcome | null {
    const content = input.trim();
    if (!/^-?\d+$/.test(content)) return null;

    return this.toOutcome(this.game.guess(+content), player);
  }

  protected botMove(bot: ReadonlyPlayer): DjsMoveOutcome | null {
    return this.toOutcome(this.game.playBot(), bot);
  }

  protected endContent(): string {
    const result = this.game.result;
    if (result?.kind === "win") {
      const message = this.answered ? this.strings.endMessages.win : this.strings.endMessages.lastPlayer;
      return format(message, {
        player: result.winners.map(p => `<@${p.id}>`).join('、'),
        answer: this.game.answer
      });
    }
    return super.endContent();
  }

  protected renderBody(): DjsTopLevelComponent[] {
    const lines = [format(this.strings.interval, { min: this.game.min, max: this.game.max })];
    if (this.game.phase === "ongoing") {
      lines.push(format(this.strings.nowPlayer, { player: `<@${this.game.players.current.id}>` }));
    }
    return [new TextDisplayBuilder().setContent(lines.join('\n'))];
  }

  private toOutcome(result: FinalCodeGuess, player: ReadonlyPlayer): DjsMoveOutcome | null {
    if (result.error) return null;

    const name = removeMd(player.username);
    if (result.tooLarge) {
      return { notice: format(this.strings.previous.tooLarge, { player: name, query: this.game.max }) };
    }
    if (result.tooSmall) {
      return { notice: format(this.strings.previous.tooSmall, { player: name, query: this.game.min }) };
    }

    this.answered = true;
    return {};
  }
}
