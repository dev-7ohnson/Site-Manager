from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework.permissions import AllowAny
from rest_framework.decorators import permission_classes



@api_view(['GET'])
@permission_classes([AllowAny])
def home_api(request):

    return Response({
        'message': 'Welcome to Site Manager API',
        'status': 'success',
        'system': 'Construction Management System'
    })