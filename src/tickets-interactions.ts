import {
  ActionRowBuilder,
  ChannelType,
  EmbedBuilder,
  MessageFlags,
  ModalBuilder,
  PermissionFlagsBits,
  TextInputBuilder,
  TextInputStyle,
  ThreadAutoArchiveDuration,
  type ButtonInteraction,
  type ChatInputCommandInteraction,
  type ModalSubmitInteraction,
  type TextChannel,
} from 'discord.js';
import {
  buildTicketPanel,
  buildTicketStaffControls,
  buildTicketSummary,
  claimTicketCase,
  createTicketCase,
  getTicketCase,
  getTicketDepartment,
  getTicketSettings,
  isSpanish,
  saveTicketSetup,
  ticketDepartments,
  updateTicketCase,
  type TicketDepartmentKey,
} from './tickets.js';

export async function setupTicketPanels(i: ChatInputCommandInteraction) {
  if (!i.guild) return;

  const channels = [
    {
      key: 'appeal' as const,
      channel: i.options.getChannel('appeals', true) as TextChannel,
    },
    {
      key: 'report' as const,
      channel: i.options.getChannel('reports', true) as TextChannel,
    },
    {
      key: 'support' as const,
      channel: i.options.getChannel('support', true) as TextChannel,
    },
  ];
  const botMember = i.guild.members.me;
  if (!botMember) throw new Error('The bot member could not be resolved.');

  const required = [
    PermissionFlagsBits.ManageChannels,
    PermissionFlagsBits.SendMessages,
    PermissionFlagsBits.EmbedLinks,
    PermissionFlagsBits.ReadMessageHistory,
    PermissionFlagsBits.CreatePrivateThreads,
    PermissionFlagsBits.SendMessagesInThreads,
    PermissionFlagsBits.ManageThreads,
  ];

  for (const item of channels) {
    if (item.channel.type !== ChannelType.GuildText) {
      await i.editReply(
        isSpanish(i.locale)
          ? 'Los tres destinos deben ser canales de texto.'
          : 'All three destinations must be text channels.',
      );
      return;
    }

    const permissions = item.channel.permissionsFor(botMember);
    if (!permissions?.has(required)) {
      await i.editReply(
        isSpanish(i.locale)
          ? 'Faltan permisos del bot en #' +
              item.channel.name +
              ': Gestionar canales, enviar mensajes, insertar enlaces, leer historial, crear hilos privados, enviar mensajes en hilos y gestionar hilos.'
          : 'The bot is missing permissions in #' +
              item.channel.name +
              ': Manage Channels, Send Messages, Embed Links, Read Message History, Create Private Threads, Send Messages in Threads and Manage Threads.',
      );
      return;
    }
  }

  const staffRoleIds = [1, 2, 3, 4, 5]
    .map((number) => i.options.getRole('staff_role_' + number)?.id)
    .filter((id): id is string => !!id);

  await saveTicketSetup(
    i.guild.id,
    staffRoleIds,
    channels.map((item) => ({ key: item.key, channelId: item.channel.id })),
  );

  for (const item of channels) {
    await item.channel.permissionOverwrites.edit(i.guild.roles.everyone, {
      SendMessages: false,
      AddReactions: false,
      CreatePublicThreads: false,
      CreatePrivateThreads: false,
    });

    for (const overwrite of item.channel.permissionOverwrites.cache.values()) {
      if (overwrite.id === botMember.id) continue;
      await item.channel.permissionOverwrites.edit(overwrite.id, {
        SendMessages: false,
        AddReactions: false,
        CreatePublicThreads: false,
        CreatePrivateThreads: false,
      });
    }

    await item.channel.permissionOverwrites.edit(botMember.id, {
      ViewChannel: true,
      SendMessages: true,
      EmbedLinks: true,
      ReadMessageHistory: true,
      CreatePrivateThreads: true,
      SendMessagesInThreads: true,
      ManageThreads: true,
    });

    const department = ticketDepartments.find((entry) => entry.key === item.key);
    if (!department) throw new Error('Ticket department definition is missing.');
    await item.channel.send(buildTicketPanel(department, isSpanish(i.locale)));
  }

  await i.editReply(
    isSpanish(i.locale)
      ? 'Paneles de tickets publicados en los tres canales. Los canales se han configurado como solo lectura para @everyone y los roles existentes.'
      : 'Ticket panels have been posted in all three channels. The channels are read-only for @everyone and existing roles.',
  );
}

async function isTicketStaff(\n  guild: NonNullable<ButtonInteraction['guild']>,\n  userId: string,\n  roleIds: string[],\n) {
  const member = await guild.members.fetch(userId);
  return (
    member.permissions.has(PermissionFlagsBits.ManageGuild) ||
    roleIds.some((roleId) => member.roles.cache.has(roleId))
  );
}

export async function handleTicketButton(i: ButtonInteraction) {
  if (!i.guild) return;

  const parts = i.customId.split(':');
  const action = parts[1];
  if (action === 'open') {
    const department = parts[2] as TicketDepartmentKey;
    const definition = ticketDepartments.find((item) => item.key === department);
    if (!definition) {
      await i.reply({
        content: isSpanish(i.locale)
          ? 'Este departamento no existe.'
          : 'This department does not exist.',
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const modal = new ModalBuilder()
      .setCustomId('tickets:form:' + department)
      .setTitle(isSpanish(i.locale) ? 'Nueva solicitud' : 'New ticket');
    const subject = new TextInputBuilder()
      .setCustomId('subject')
      .setLabel(isSpanish(i.locale) ? 'Asunto' : 'Subject')
      .setStyle(TextInputStyle.Short)
      .setMaxLength(100)
      .setRequired(true);
    const details = new TextInputBuilder()
      .setCustomId('details')
      .setLabel(isSpanish(i.locale) ? 'Describe el caso' : 'Describe your case')
      .setStyle(TextInputStyle.Paragraph)
      .setMaxLength(1500)
      .setRequired(true);
    modal.addComponents(
      new ActionRowBuilder<TextInputBuilder>().addComponents(subject),
      new ActionRowBuilder<TextInputBuilder>().addComponents(details),
    );
    await i.showModal(modal);
    return;
  }

  const id = Number(parts[2]);
  if (!Number.isSafeInteger(id) || id <= 0) {
    await i.reply({ content: 'Invalid ticket reference.', flags: MessageFlags.Ephemeral });
    return;
  }

  const ticket = await getTicketCase(id);
  if (!ticket || ticket.guild_id !== i.guild.id || !ticket.thread_id) {
    await i.reply({
      content: isSpanish(i.locale) ? 'No se encuentra este caso.' : 'Ticket not found.',
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  const settings = await getTicketSettings(i.guild.id);
  if (!(await isTicketStaff(i.guild, i.user.id, settings.staff_role_ids))) {
    await i.reply({
      content: isSpanish(i.locale)
        ? 'Solo el equipo de soporte puede usar estos controles.'
        : 'Only ticket staff can use these controls.',
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  if (!['open', 'claimed'].includes(ticket.status)) {
    await i.reply({
      content: isSpanish(i.locale)
        ? 'Este caso ya está cerrado o decidido.'
        : 'This ticket is already closed or decided.',
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  if (action === 'approve' || action === 'deny') {
    const modal = new ModalBuilder()
      .setCustomId('tickets:decision:' + action + ':' + id)
      .setTitle(
        action === 'approve'
          ? isSpanish(i.locale)
            ? 'Aprobar caso'
            : 'Approve ticket'
          : isSpanish(i.locale)
            ? 'Denegar caso'
            : 'Deny ticket',
      );
    const reason = new TextInputBuilder()
      .setCustomId('reason')
      .setLabel(isSpanish(i.locale) ? 'Motivo' : 'Reason')
      .setStyle(TextInputStyle.Paragraph)
      .setMaxLength(1000)
      .setRequired(true);
    modal.addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(reason));
    await i.showModal(modal);
    return;
  }

  if (action === 'claim') {
    if (ticket.assigned_staff_id && ticket.assigned_staff_id !== i.user.id) {
      await i.reply({
        content: isSpanish(i.locale)
          ? 'Este caso ya lo ha reclamado otro miembro del equipo.'
          : 'Another staff member has already claimed this ticket.',
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (ticket.assigned_staff_id) {\n      await updateTicketCase(id, { status: 'claimed' });\n    } else if (!(await claimTicketCase(id, i.user.id))) {\n      await i.reply({\n        content: isSpanish(i.locale)\n          ? 'Otro miembro del equipo acaba de reclamar este caso.'\n          : 'Another staff member just claimed this ticket.',\n        flags: MessageFlags.Ephemeral,\n      });\n      return;\n    }
    const thread = await i.guild.channels.fetch(ticket.thread_id);
    if (thread?.isThread()) {
      const updated = {
        ...ticket,
        status: 'claimed' as const,
        assigned_staff_id: i.user.id,
      };
      await thread.send({
        embeds: [
          new EmbedBuilder()
            .setColor(0x5865f2)
            .setDescription(
              (isSpanish(i.locale) ? 'Caso reclamado por ' : 'Ticket claimed by ') +
                i.user.username +
                '.',
            ),
        ],
      });
      await i.message.edit({
        embeds: [buildTicketSummary(updated, isSpanish(i.locale))],
        components: buildTicketStaffControls(id, isSpanish(i.locale)),
      });
    }
    await i.reply({
      content: isSpanish(i.locale) ? 'Has reclamado este caso.' : 'You claimed this ticket.',
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  if (action === 'close') {
    await updateTicketCase(id, { status: 'closed', closed_at: new Date().toISOString() });
    const thread = await i.guild.channels.fetch(ticket.thread_id);
    if (thread?.isThread()) {
      await thread.send({
        embeds: [
          new EmbedBuilder()
            .setColor(0x747f8d)
            .setDescription(
              isSpanish(i.locale)
                ? 'Caso cerrado por ' + i.user.username + '.'
                : 'Ticket closed by ' + i.user.username + '.',
            ),
        ],
      });
      await thread.setLocked(true);
      await thread.setArchived(true);
    }
    await i.reply({
      content: isSpanish(i.locale) ? 'Caso cerrado.' : 'Ticket closed.',
      flags: MessageFlags.Ephemeral,
    });
  }
}

export async function handleTicketModal(i: ModalSubmitInteraction) {
  if (!i.guild) return;

  const parts = i.customId.split(':');
  if (parts[1] === 'form') {
    const department = parts[2] as TicketDepartmentKey;
    const config = await getTicketDepartment(i.guild.id, department);
    if (!config) {
      await i.reply({
        content: isSpanish(i.locale)
          ? 'Este panel no está configurado.'
          : 'This panel is not configured.',
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    await i.deferReply({ flags: MessageFlags.Ephemeral });
    const subject = i.fields.getTextInputValue('subject').trim();
    const details = i.fields.getTextInputValue('details').trim();
    if (!subject || !details) {
      await i.editReply(
        isSpanish(i.locale)
          ? 'Completa el asunto y la descripción.'
          : 'Please complete the subject and description.',
      );
      return;
    }

    const ticket = await createTicketCase({
      guildId: i.guild.id,
      department,
      userId: i.user.id,
      username: i.user.username,
      subject,
      details,
    });
    const parent = await i.guild.channels.fetch(config.panel_channel_id);
    if (!parent || parent.type !== ChannelType.GuildText) {
      await updateTicketCase(ticket.id, { status: 'error' });
      await i.editReply(
        isSpanish(i.locale)
          ? 'No se pudo abrir el hilo. Contacta con el equipo de soporte.'
          : 'The private thread could not be opened. Contact staff.',
      );
      return;
    }

    try {
      const thread = await parent.threads.create({
        name: ticket.case_number + ' · ' + subject.slice(0, 70),
        autoArchiveDuration: ThreadAutoArchiveDuration.OneDay,
        type: ChannelType.PrivateThread,
        invitable: false,
        reason: 'Hexguard security ticket ' + ticket.case_number,
      });
      await thread.members.add(i.user.id);

      const settings = await getTicketSettings(i.guild.id);
      const members = await i.guild.members.fetch();
      const staff = members.filter(
        (member) =>
          member.permissions.has(PermissionFlagsBits.ManageGuild) ||
          settings.staff_role_ids.some((roleId) => member.roles.cache.has(roleId)),
      );
      for (const member of staff.values()) {
        if (member.id !== i.user.id) {
          await thread.members.add(member.id).catch(() => undefined);
        }
      }

      await updateTicketCase(ticket.id, { thread_id: thread.id });
      await thread.send({
        content:
          '<@' +
          i.user.id +
          '> · ' +
          (isSpanish(i.locale)
            ? 'Tu solicitud se ha creado.'
            : 'Your ticket has been created.'),
        embeds: [buildTicketSummary(ticket, isSpanish(i.locale))],
        components: buildTicketStaffControls(ticket.id, isSpanish(i.locale)),
        allowedMentions: { users: [i.user.id] },
      });
      await i.editReply(
        (isSpanish(i.locale) ? 'Caso creado: ' : 'Ticket created: ') +
          ticket.case_number +
          '.',
      );
    } catch (error) {
      await updateTicketCase(ticket.id, { status: 'error' });
      console.error('Ticket thread creation failed:', error);
      await i.editReply(
        isSpanish(i.locale)
          ? 'No se pudo crear el hilo privado. El caso quedó marcado para revisión del administrador.'
          : 'The private thread could not be created. The case was flagged for administrator review.',
      );
    }
    return;
  }

  if (parts[1] === 'decision') {
    const decision = parts[2] as 'approve' | 'deny';
    const id = Number(parts[3]);
    const ticket = await getTicketCase(id);
    if (!ticket || ticket.guild_id !== i.guild.id || !ticket.thread_id) {
      await i.reply({
        content: isSpanish(i.locale) ? 'No se encuentra este caso.' : 'Ticket not found.',
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const settings = await getTicketSettings(i.guild.id);
    if (!(await isTicketStaff(i.guild, i.user.id, settings.staff_role_ids))) {
      await i.reply({
        content: isSpanish(i.locale)
          ? 'Solo el equipo de soporte puede decidir este caso.'
          : 'Only ticket staff can decide this ticket.',
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    if (!['open', 'claimed'].includes(ticket.status)) {
      await i.reply({
        content: isSpanish(i.locale)
          ? 'Este caso ya no admite decisiones.'
          : 'This ticket can no longer be decided.',
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const reason = i.fields.getTextInputValue('reason').trim();
    if (!reason) {
      await i.reply({
        content: isSpanish(i.locale) ? 'El motivo es obligatorio.' : 'A reason is required.',
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const status = decision === 'approve' ? 'approved' : 'denied';
    await updateTicketCase(id, {\n      status,\n      decision_reason: reason,\n      closed_at: new Date().toISOString(),\n    });
    const thread = await i.guild.channels.fetch(ticket.thread_id);
    if (thread?.isThread()) {
      await thread.send({
        embeds: [
          new EmbedBuilder()
            .setColor(decision === 'approve' ? 0x2ecc71 : 0xe74c3c)
            .setTitle(
              decision === 'approve'
                ? isSpanish(i.locale)
                  ? 'Caso aprobado'
                  : 'Ticket approved'
                : isSpanish(i.locale)
                  ? 'Caso denegado'
                  : 'Ticket denied',
            )
            .setDescription(
              '**' +
                (isSpanish(i.locale) ? 'Responsable' : 'Staff') +
                ':** ' +
                i.user.username +
                '\n**' +
                (isSpanish(i.locale) ? 'Motivo' : 'Reason') +
                ':** ' +
                reason,
            )
            .setTimestamp(),
        ],
      });
      await thread.setLocked(true);
      await thread.setArchived(true);
    }
    await i.reply({
      content: isSpanish(i.locale) ? 'Decisión guardada.' : 'Decision saved.',
      flags: MessageFlags.Ephemeral,
    });
  }
}
