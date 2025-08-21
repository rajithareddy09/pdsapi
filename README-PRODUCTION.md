# Atproto Production Deployment Guide

This guide will help you deploy a production-ready atproto instance with database seeding and all necessary services.

## 🚀 Quick Start

1. **Clone the repository**
   ```bash
   git clone https://github.com/bluesky-social/atproto.git
   cd atproto
   ```

2. **Configure environment**
   ```bash
   cp env.example .env
   # Edit .env with your production values
   ```

3. **Deploy**
   ```bash
   chmod +x deploy.sh
   ./deploy.sh
   ```

## 📋 Prerequisites

- **Docker** (version 20.10+)
- **Docker Compose** (version 2.0+)
- **Node.js** (version 18.7+)
- **pnpm** (version 8.0+)
- **Git**
- **OpenSSL** (for key generation)

### System Requirements

- **CPU**: 4+ cores recommended
- **RAM**: 8GB+ recommended
- **Storage**: 50GB+ available space
- **Network**: Stable internet connection

## 🔧 Configuration

### Environment Variables

Copy `env.example` to `.env` and configure the following variables:

#### Required Variables

```bash
# Database Configuration
DB_PASSWORD=your_secure_database_password

# Redis Configuration  
REDIS_PASSWORD=your_secure_redis_password

# Service Hostnames
PDS_HOSTNAME=your-domain.com

# Ozone Signing Key (will be auto-generated if not set)
OZONE_SIGNING_KEY=your_ozone_signing_key_here

# Admin Account
SEED_ADMIN_EMAIL=admin@your-domain.com
SEED_ADMIN_PASSWORD=your_secure_admin_password
```

#### Optional Variables

```bash
# Email Configuration (for PDS)
SMTP_URL=smtp://username:password@smtp.example.com:587
EMAIL_FROM_ADDRESS=noreply@your-domain.com
EMAIL_FROM_NAME=Your Atproto Instance

# Invite System
INVITE_REQUIRED=false
INVITE_CODE=your_invite_code_here

# Custom Domain
DOMAIN_NAME=your-domain.com
```

## 🏗️ Architecture

The production deployment includes:

- **PostgreSQL** (Database)
- **Redis** (Caching)
- **PLC** (DID Placeholder Server)
- **PDS** (Personal Data Server)
- **Bsky App View** (Application View)
- **Ozone** (Moderation Service)
- **Nginx** (Reverse Proxy)
- **Seeder** (Database Population)

### Service Ports

| Service | Port | Description |
|---------|------|-------------|
| Nginx | 80/443 | Main entry point |
| PDS | 2583 | Personal Data Server |
| Bsky | 2584 | App View |
| Ozone | 2587 | Moderation |
| PLC | 2582 | DID Placeholder |
| PostgreSQL | 5432 | Database |
| Redis | 6379 | Cache |

## 🌱 Database Seeding

The deployment automatically creates:

### Admin Account
- **Email**: Configured in `SEED_ADMIN_EMAIL`
- **Password**: Configured in `SEED_ADMIN_PASSWORD`
- **Handle**: `admin.your-domain.com`
- **Role**: System Administrator with moderation privileges

### Sample Users
- **Alice** (`alice.example`) - Community member
- **Bob** (`bob.example`) - Tech enthusiast
- **Carol** (`carol.example`) - Artist
- **Dan** (`dan.example`) - Developer

### Sample Content
- Welcome posts from each user
- Follow relationships between users
- Likes, reposts, and replies
- Sample moderation lists and labels

## 🚀 Deployment Commands

### Full Deployment
```bash
./deploy.sh
```

### Update Existing Deployment
```bash
./deploy.sh --update
```

### Check Service Health
```bash
./deploy.sh --health
```

### Run Seeding Only
```bash
./deploy.sh --seed
```

### Manual Docker Commands

```bash
# Start all services
docker-compose -f docker-compose.prod.yml up -d

# View logs
docker-compose -f docker-compose.prod.yml logs -f

# Stop services
docker-compose -f docker-compose.prod.yml down

# Restart specific service
docker-compose -f docker-compose.prod.yml restart pds

# Check service status
docker-compose -f docker-compose.prod.yml ps
```

## 🔍 Monitoring & Logs

### View Service Logs
```bash
# All services
docker-compose -f docker-compose.prod.yml logs -f

# Specific service
docker-compose -f docker-compose.prod.yml logs -f pds
docker-compose -f docker-compose.prod.yml logs -f bsky
docker-compose -f docker-compose.prod.yml logs -f ozone
```

### Health Checks
```bash
# Check service health
curl http://localhost:2583/xrpc/com.atproto.server.describeServer
curl http://localhost:2584/xrpc/com.atproto.server.describeServer
curl http://localhost:2587/xrpc/com.atproto.server.describeServer
```

### Database Monitoring
```bash
# Connect to PostgreSQL
docker exec -it atproto_postgres psql -U atproto -d atproto

# Check database size
docker exec -it atproto_postgres psql -U atproto -d atproto -c "SELECT pg_size_pretty(pg_database_size('atproto'));"
```

## 🔒 Security Considerations

### SSL/TLS Configuration

1. **Obtain SSL certificates** for your domain
2. **Update nginx.conf** with SSL configuration
3. **Uncomment HTTPS server block** in nginx.conf
4. **Mount SSL certificates** in docker-compose.prod.yml

### Firewall Configuration

```bash
# Allow only necessary ports
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw allow 22/tcp  # SSH
sudo ufw enable
```

### Regular Updates

```bash
# Update system packages
sudo apt update && sudo apt upgrade -y

# Update Docker images
./deploy.sh --update

# Rotate secrets periodically
# Update .env file with new passwords/keys
```

## 🛠️ Troubleshooting

### Common Issues

#### Service Won't Start
```bash
# Check logs
docker-compose -f docker-compose.prod.yml logs [service_name]

# Check resource usage
docker stats

# Restart service
docker-compose -f docker-compose.prod.yml restart [service_name]
```

#### Database Connection Issues
```bash
# Check PostgreSQL status
docker exec -it atproto_postgres pg_isready -U atproto

# Check database logs
docker-compose -f docker-compose.prod.yml logs postgres
```

#### Memory Issues
```bash
# Check memory usage
free -h
docker stats

# Increase swap if needed
sudo fallocate -l 4G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
```

#### Port Conflicts
```bash
# Check what's using a port
sudo netstat -tulpn | grep :2583

# Kill process using port
sudo kill -9 [PID]
```

### Performance Optimization

#### Database Optimization
```sql
-- Add to PostgreSQL configuration
shared_buffers = 256MB
effective_cache_size = 1GB
work_mem = 4MB
maintenance_work_mem = 64MB
```

#### Redis Optimization
```bash
# Add to Redis configuration
maxmemory 512mb
maxmemory-policy allkeys-lru
```

#### Nginx Optimization
```nginx
# Add to nginx.conf
worker_processes auto;
worker_connections 1024;
keepalive_timeout 65;
```

## 📊 Backup & Recovery

### Database Backup
```bash
# Create backup
docker exec atproto_postgres pg_dump -U atproto atproto > backup_$(date +%Y%m%d_%H%M%S).sql

# Restore backup
docker exec -i atproto_postgres psql -U atproto atproto < backup_file.sql
```

### Volume Backup
```bash
# Backup volumes
docker run --rm -v atproto_postgres_data:/data -v $(pwd):/backup alpine tar czf /backup/postgres_backup.tar.gz -C /data .
docker run --rm -v atproto_redis_data:/data -v $(pwd):/backup alpine tar czf /backup/redis_backup.tar.gz -C /data .
```

### Automated Backup Script
```bash
#!/bin/bash
# backup.sh
DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/backups/atproto_$DATE"

mkdir -p $BACKUP_DIR

# Database backup
docker exec atproto_postgres pg_dump -U atproto atproto > $BACKUP_DIR/database.sql

# Volume backups
docker run --rm -v atproto_postgres_data:/data -v $BACKUP_DIR:/backup alpine tar czf /backup/postgres.tar.gz -C /data .
docker run --rm -v atproto_redis_data:/data -v $BACKUP_DIR:/backup alpine tar czf /backup/redis.tar.gz -C /data .

echo "Backup completed: $BACKUP_DIR"
```

## 🔄 Maintenance

### Regular Maintenance Tasks

1. **Weekly**
   - Check service logs for errors
   - Monitor disk space usage
   - Review security updates

2. **Monthly**
   - Update system packages
   - Rotate logs
   - Performance review

3. **Quarterly**
   - Full backup verification
   - Security audit
   - Performance optimization

### Update Procedures

```bash
# 1. Backup current deployment
./backup.sh

# 2. Update code
git pull origin main

# 3. Update deployment
./deploy.sh --update

# 4. Verify deployment
./deploy.sh --health
```

## 📞 Support

For issues and questions:

1. **Check logs** for error messages
2. **Review this documentation**
3. **Search existing issues** on GitHub
4. **Create a new issue** with detailed information

### Useful Commands

```bash
# System information
docker version
docker-compose version
node --version
pnpm --version

# Service information
docker-compose -f docker-compose.prod.yml ps
docker-compose -f docker-compose.prod.yml top

# Resource usage
docker stats
df -h
free -h
```

## 📝 License

This deployment guide is part of the atproto project and is licensed under the same terms as the main project.
