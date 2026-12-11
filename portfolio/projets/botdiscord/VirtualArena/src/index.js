import { Client, Events, GatewayIntentBits, MessageFlags } from 'discord.js';
import { loadCommands } from './loadCommands.js';

const client = new Client({ intents: [GatewayIntentBits.Guilds] });
const commands = await loadCommands();

client.once(Events.ClientReady, (c) => {
  console.log(`✅ Connecté en tant que ${c.user.tag}`);
});

client.on(Events.InteractionCreate, async (interaction) => {
  try {
    // Autocomplétion (ex : choix de pari)
    if (interaction.isAutocomplete()) {
      await commands.get(interaction.commandName)?.autocomplete?.(interaction);
      return;
    }
    // Commandes slash
    if (interaction.isChatInputCommand()) {
      await commands.get(interaction.commandName)?.execute(interaction);
      return;
    }
    // Boutons, menus et formulaires : customId au format "commande:action:..." → fonction bouton() de la commande
    if (interaction.isButton() || interaction.isStringSelectMenu() || interaction.isModalSubmit()) {
      const [nom, ...args] = interaction.customId.split(':');
      await commands.get(nom)?.bouton?.(interaction, args);
    }
  } catch (err) {
    console.error(err);
    if (!interaction.isRepliable()) return;
    const reply = { content: 'Oups, une erreur est survenue.', flags: MessageFlags.Ephemeral };
    if (interaction.replied || interaction.deferred) await interaction.followUp(reply).catch(() => {});
    else await interaction.reply(reply).catch(() => {});
  }
});

client.login(process.env.DISCORD_TOKEN);
