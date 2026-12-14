import { REST, Routes } from 'discord.js';
import { loadCommands } from './loadCommands.js';

const { DISCORD_TOKEN, CLIENT_ID, GUILD_ID } = process.env;
const commands = [...(await loadCommands()).values()].map((c) => c.data.toJSON());
const rest = new REST().setToken(DISCORD_TOKEN);

// Avec GUILD_ID : commandes visibles tout de suite sur ton serveur de test.
// Sans GUILD_ID : commandes globales (tous les serveurs, peut prendre un peu de temps).
const route = GUILD_ID
  ? Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID)
  : Routes.applicationCommands(CLIENT_ID);

const data = await rest.put(route, { body: commands });
console.log(`✅ ${data.length} commande(s) enregistrée(s)${GUILD_ID ? ' sur le serveur de test' : ' globalement'}.`);
