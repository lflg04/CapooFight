#include "buffchoosing.h"
#include "ui_buffchoosing.h"
#include "configuresmanage.h"
BuffChoosing::BuffChoosing(GameWidget* parent1,QWidget *parent) :
    QWidget(parent),
    ui(new Ui::BuffChoosing)
{
    parentwidget=parent1;

    ui->setupUi(this);

    this->setAttribute(Qt::WA_StyledBackground);
    this->setAttribute(Qt::WA_DeleteOnClose);

    connect(ui->DEF,&QPushButton::clicked,[=](){
        if(!parentwidget){ this->close(); return; }
        parentwidget->CapooEnhance(1);
        parentwidget->GameContinue();
        this->close();
    });

    connect(ui->ATK,&QPushButton::clicked,[=](){
        if(!parentwidget){ this->close(); return; }
        parentwidget->CapooEnhance(2);
        parentwidget->GameContinue();
        this->close();
    });

    connect(ui->Speed,&QPushButton::clicked,[=](){
        if(!parentwidget){ this->close(); return; }
        parentwidget->CapooEnhance(3);
        parentwidget->GameContinue();
        this->close();
    });
}

BuffChoosing::~BuffChoosing()
{
    delete ui;
}
