import { MessageFlags } from 'discord.js';

export type TicketErrorInteraction = {
  locale: string;
  deferred: boolean;
  replied: boolean;
  reply: (options: { content: string; flags: MessageFlags.Ephemeral }) => Promise<unknown>;
  followUp: (options: { content: string; flags: MessageFlags.Ephemeral }) => Promise<unknown>;
};

export async function runTicketHandlerSafely(
  interaction: TicketErrorInteraction,
  label: string,
  handler: () => Promise<unknown>,
): Promise<void> {
  try {
    await handler();
  } catch (error) {
    console.error(label, error);
    const content = interaction.locale.toLowerCase().startsWith('es')
      ? 'No se pudo completar la acción de tickets. Inténtalo de nuevo más tarde.'
      : 'The ticket action could not be completed. Please try again later.';
    try {
      const payload: { content: string; flags: MessageFlags.Ephemeral } = {
        content,
        flags: MessageFlags.Ephemeral,
      };
      if (interaction.deferred || interaction.replied) await interaction.followUp(payload);
      else await interaction.reply(payload);
    } catch {
      // The interaction may have expired or Discord may be unavailable.
    }
  }
}
