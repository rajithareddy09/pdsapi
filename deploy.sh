#!/bin/bash

# Atproto Production Deployment Script
# This script builds and deploys the atproto services to production

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Function to check if command exists
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# Function to check prerequisites
check_prerequisites() {
    print_status "Checking prerequisites..."
    
    local missing_deps=()
    
    if ! command_exists docker; then
        missing_deps+=("docker")
    fi
    
    if ! command_exists docker-compose; then
        missing_deps+=("docker-compose")
    fi
    
    if ! command_exists node; then
        missing_deps+=("node")
    fi
    
    if ! command_exists pnpm; then
        missing_deps+=("pnpm")
    fi
    
    if [ ${#missing_deps[@]} -ne 0 ]; then
        print_error "Missing required dependencies: ${missing_deps[*]}"
        print_error "Please install the missing dependencies and try again."
        exit 1
    fi
    
    print_success "All prerequisites are installed"
}

# Function to validate environment file
validate_env() {
    print_status "Validating environment configuration..."
    
    if [ ! -f .env ]; then
        print_error ".env file not found. Please copy env.example to .env and configure it."
        exit 1
    fi
    
    # Check for required environment variables
    local required_vars=(
        "DB_PASSWORD"
        "REDIS_PASSWORD"
        "PDS_HOSTNAME"
        "OZONE_SIGNING_KEY"
        "SEED_ADMIN_EMAIL"
        "SEED_ADMIN_PASSWORD"
    )
    
    local missing_vars=()
    
    for var in "${required_vars[@]}"; do
        if ! grep -q "^${var}=" .env || grep -q "^${var}=$" .env || grep -q "^${var}=your_" .env; then
            missing_vars+=("$var")
        fi
    done
    
    if [ ${#missing_vars[@]} -ne 0 ]; then
        print_error "Missing or unconfigured environment variables: ${missing_vars[*]}"
        print_error "Please update your .env file with proper values."
        exit 1
    fi
    
    print_success "Environment configuration is valid"
}

# Function to build Docker images
build_images() {
    print_status "Building Docker images..."
    
    # Build PDS image
    print_status "Building PDS image..."
    docker build -f services/pds/Dockerfile -t atproto_pds:latest .
    
    # Build Bsky image
    print_status "Building Bsky image..."
    docker build -f services/bsky/Dockerfile -t atproto_bsky:latest .
    
    # Build Ozone image
    print_status "Building Ozone image..."
    docker build -f services/ozone/Dockerfile -t atproto_ozone:latest .
    
    # Build Seeder image
    print_status "Building Seeder image..."
    docker build -f Dockerfile.seeder -t atproto_seeder:latest .
    
    print_success "All Docker images built successfully"
}

# Function to generate secure keys
generate_keys() {
    print_status "Generating secure keys..."
    
    # Generate Ozone signing key if not set
    if grep -q "OZONE_SIGNING_KEY=your_ozone_signing_key_here" .env; then
        local ozone_key=$(openssl rand -hex 32)
        sed -i "s/OZONE_SIGNING_KEY=your_ozone_signing_key_here/OZONE_SIGNING_KEY=$ozone_key/" .env
        print_success "Generated Ozone signing key"
    fi
    
    # Generate database password if not set
    if grep -q "DB_PASSWORD=your_secure_database_password" .env; then
        local db_password=$(openssl rand -base64 32)
        sed -i "s/DB_PASSWORD=your_secure_database_password/DB_PASSWORD=$db_password/" .env
        print_success "Generated database password"
    fi
    
    # Generate Redis password if not set
    if grep -q "REDIS_PASSWORD=your_secure_redis_password" .env; then
        local redis_password=$(openssl rand -base64 32)
        sed -i "s/REDIS_PASSWORD=your_secure_redis_password/REDIS_PASSWORD=$redis_password/" .env
        print_success "Generated Redis password"
    fi
}

# Function to start services
start_services() {
    print_status "Starting atproto services..."
    
    # Start core services (database, redis, plc)
    docker-compose -f docker-compose.prod.yml up -d postgres redis plc
    
    # Wait for database to be ready
    print_status "Waiting for database to be ready..."
    sleep 30
    
    # Start PDS
    print_status "Starting PDS..."
    docker-compose -f docker-compose.prod.yml up -d pds
    
    # Wait for PDS to be ready
    print_status "Waiting for PDS to be ready..."
    sleep 30
    
    # Start Bsky and Ozone
    print_status "Starting Bsky and Ozone..."
    docker-compose -f docker-compose.prod.yml up -d bsky ozone
    
    # Wait for services to be ready
    print_status "Waiting for services to be ready..."
    sleep 30
    
    # Start Nginx
    print_status "Starting Nginx..."
    docker-compose -f docker-compose.prod.yml up -d nginx
    
    print_success "All services started successfully"
}

# Function to run database seeding
run_seeding() {
    print_status "Running database seeding..."
    
    # Run the seeder
    docker-compose -f docker-compose.prod.yml --profile seed run --rm seeder
    
    print_success "Database seeding completed"
}

# Function to check service health
check_health() {
    print_status "Checking service health..."
    
    local services=("pds" "bsky" "ozone" "plc")
    local ports=(2583 2584 2587 2582)
    
    for i in "${!services[@]}"; do
        local service="${services[$i]}"
        local port="${ports[$i]}"
        
        if curl -f "http://localhost:$port/xrpc/com.atproto.server.describeServer" >/dev/null 2>&1; then
            print_success "$service is healthy (port $port)"
        else
            print_warning "$service health check failed (port $port)"
        fi
    done
}

# Function to display deployment info
display_info() {
    print_success "Atproto deployment completed successfully!"
    echo
    echo "🔗 Service URLs:"
    echo "   PDS: http://localhost:2583"
    echo "   Bsky App View: http://localhost:2584"
    echo "   Ozone: http://localhost:2587"
    echo "   PLC: http://localhost:2582"
    echo "   Nginx (Main): http://localhost:80"
    echo
    echo "📋 Admin Account:"
    echo "   Email: $(grep SEED_ADMIN_EMAIL .env | cut -d'=' -f2)"
    echo "   Password: $(grep SEED_ADMIN_PASSWORD .env | cut -d'=' -f2)"
    echo
    echo "📝 Sample Users:"
    echo "   alice.example / alice_password"
    echo "   bob.example / bob_password"
    echo "   carol.example / carol_password"
    echo "   dan.example / dan_password"
    echo
    echo "🔧 Management Commands:"
    echo "   View logs: docker-compose -f docker-compose.prod.yml logs -f"
    echo "   Stop services: docker-compose -f docker-compose.prod.yml down"
    echo "   Restart services: docker-compose -f docker-compose.prod.yml restart"
    echo "   Update services: ./deploy.sh --update"
    echo
}

# Function to update services
update_services() {
    print_status "Updating atproto services..."
    
    # Pull latest changes
    git pull origin main
    
    # Rebuild and restart services
    build_images
    docker-compose -f docker-compose.prod.yml down
    start_services
    
    print_success "Services updated successfully"
}

# Main deployment function
deploy() {
    print_status "Starting atproto production deployment..."
    
    check_prerequisites
    validate_env
    generate_keys
    build_images
    start_services
    run_seeding
    check_health
    display_info
}

# Parse command line arguments
case "${1:-}" in
    --update)
        update_services
        ;;
    --health)
        check_health
        ;;
    --seed)
        run_seeding
        ;;
    --help)
        echo "Usage: $0 [OPTION]"
        echo
        echo "Options:"
        echo "  --update    Update existing deployment"
        echo "  --health    Check service health"
        echo "  --seed      Run database seeding only"
        echo "  --help      Show this help message"
        echo
        echo "Default: Full deployment"
        ;;
    *)
        deploy
        ;;
esac
