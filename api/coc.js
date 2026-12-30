module.exports = async function handler(req, res) {
  const { type, tag } = req.query;
  const token = process.env.COC_API_TOKEN;

  if (!token) {
    return res.status(500).json({ error: 'Vercel හි COC_API_TOKEN variable එක දාලා නැහැ.' });
  }

  const cleanTag = String(tag || '').replace(/^#/, '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  if (!cleanTag) {
    return res.status(400).json({ error: 'වලංගු Clan Tag එකක් දෙන්න.' });
  }

  const endpoint =
    type === 'war'
      ? `https://cocproxy.royaleapi.dev/v1/clans/%23${cleanTag}/currentwar`
      : `https://cocproxy.royaleapi.dev/v1/clans/%23${cleanTag}`;

  try {
    const response = await fetch(endpoint, {
      headers: { Authorization: `Bearer ${token}` },
    });

    const rawText = await response.text();
    let data = {};
    try {
      data = JSON.parse(rawText);
    } catch (_) {
      return res.status(502).json({ error: 'CoC Proxy server එකෙන් හරි response එකක් ආවේ නැහැ. ටිකකින් ආයේ try කරන්න.' });
    }

    if (!response.ok) {
      if (data.reason === 'accessDenied.invalidIp') {
        return res.status(403).json({ error: 'API Key එකේ Allowed IP එක වැරදියි (45.79.218.79 දාන්න).' });
      }
      if (response.status === 403 && type === 'war') {
        return res.status(403).json({ error: 'මේ Clan එකේ War Log එක Private දාලා තියෙන්නේ (Public කරන්න).' });
      }
      if (response.status === 404) {
        return res.status(404).json({ error: 'මේ Tag එකෙන් Clan එකක් හොයාගන්න බැරි වුණා.' });
      }
      return res.status(response.status).json({ error: data.message || 'CoC API Error එකක් ආවා.' });
    }

    if (type === 'war') {
      return res.status(200).json({
        state: data.state || 'notInWar',
        teamSize: data.teamSize || 0,
        attacksPerMember: data.attacksPerMember || 2,
        clan: data.clan
          ? {
              name: data.clan.name,
              tag: data.clan.tag,
              badgeUrl: data.clan.badgeUrls?.medium || '',
              clanLevel: data.clan.clanLevel || 0,
              stars: data.clan.stars || 0,
              destruction: Number(data.clan.destructionPercentage || 0),
              attacks: data.clan.attacks || 0,
            }
          : null,
        opponent: data.opponent
          ? {
              name: data.opponent.name,
              tag: data.opponent.tag,
              badgeUrl: data.opponent.badgeUrls?.medium || '',
              clanLevel: data.opponent.clanLevel || 0,
              stars: data.opponent.stars || 0,
              destruction: Number(data.opponent.destructionPercentage || 0),
              attacks: data.opponent.attacks || 0,
            }
          : null,
      });
    }

    const leader = Array.isArray(data.memberList)
      ? data.memberList.find((m) => m.role === 'leader')
      : null;

    return res.status(200).json({
      name: data.name,
      tag: data.tag,
      badgeUrl: data.badgeUrls?.medium || '',
      clanLevel: data.clanLevel || 1,
      members: data.members || 0,
      warWins: data.warWins || 0,
      warWinStreak: data.warWinStreak || 0,
      isWarLogPublic: Boolean(data.isWarLogPublic),
      leaderName: leader ? leader.name : 'Unknown',
    });
  } catch (err) {
    return res.status(500).json({ error: 'CoC API server එකට connect වෙන්න බැරි වුණා.' });
  }
};
