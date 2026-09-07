# Pages (Frontend Deployment)

```bash
# Create Pages project
wrangler pages project create my-site

# Deploy directory to Pages
wrangler pages deploy ./dist

# Deploy with specific branch
wrangler pages deploy ./dist --branch main

# List deployments
wrangler pages deployment list --project-name my-site
```

Pages project deployment. `wrangler <command> --help` and https://developers.cloudflare.com/workers/wrangler/commands/ carry the complete flag list.
