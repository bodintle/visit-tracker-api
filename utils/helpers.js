function isDomainAllowed(domain, allowedDomains = []) {
    if (!domain) return false;

    const cleanDomain = domain.toLowerCase().trim();
    const devDomains = process.env.DEV_ALLOWED_DOMAINS ? process.env.DEV_ALLOWED_DOMAINS.split(',').map((d) => d.trim().toLowerCase())
        : [];

    if (devDomains.includes(cleanDomain)) return true;
    return Array.isArray(allowedDomains) && allowedDomains.some((d) => d.toLowerCase().trim() === cleanDomain);
}

module.exports = {
    isDomainAllowed,
};