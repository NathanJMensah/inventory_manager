#!/usr/bin/env bash
# Render build command for the Django Web Service (SRS 2.4).
set -o errexit
pip install -r requirements.txt
python manage.py collectstatic --no-input
python manage.py migrate
